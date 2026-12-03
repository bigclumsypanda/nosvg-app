use std::collections::VecDeque;

use visioncortex::{BinaryImage, CompoundPath, CompoundPathElement, PathSimplifyMode};
use vtracer::CancelToken;

use super::analysis::TraceEntry;
use super::distance::{inside_distance, neighbors8};
use super::error::VectorizeError;
use super::graph::NO_REGION;
use super::jobs::checkpoint;
use super::paths::number;
use super::types::SharedOutline;

const UNREACHED: u32 = u32::MAX;

const NOBODY: u16 = u16::MAX;

const CORNER_DEGREES: f64 = 60.0;
const SEGMENT_LENGTH: f64 = 4.0;
const MAX_ITERATIONS: usize = 10;
const SPLICE_DEGREES: f64 = 45.0;

const MIN_PIECE_PIXELS: usize = 8;

pub fn share(
    entry: &TraceEntry,
    outline: &str,
    owners: &[Vec<String>],
    cancel: &CancelToken,
) -> Result<SharedOutline, VectorizeError> {
    let regions = &entry.result.regions;
    let line_region = regions
        .iter()
        .position(|region| region.id == outline)
        .ok_or_else(|| VectorizeError::Input(format!("the trace has no region '{outline}'")))?;

    let mut owner_of = vec![NOBODY; regions.len()];

    for (owner, ids) in owners.iter().enumerate() {
        for id in ids {
            let at = regions
                .iter()
                .position(|region| &region.id == id)
                .ok_or_else(|| VectorizeError::Input(format!("the trace has no region '{id}'")))?;

            if at != line_region {
                owner_of[at] = owner as u16;
            }
        }
    }

    let (width, height) = (
        entry.image.rgba.width() as usize,
        entry.image.rgba.height() as usize,
    );
    let line: Vec<bool> = entry
        .labels
        .iter()
        .map(|&label| label == line_region as u32)
        .collect();
    let slack = slack(&line, width, height);
    let scale = entry.image.scale;
    let crumb = MIN_PIECE_PIXELS.max((slack * slack) as usize);
    let mut taken = vec![false; line.len()];
    let mut kept_by_owner = Vec::with_capacity(owners.len());

    for owner in 0..owners.len() as u16 {
        checkpoint(cancel)?;

        let distance = along_line(entry, &line, &owner_of, owner, (width, height));
        let mut kept = vec![false; line.len()];

        for cluster in binary(
            (0..line.len()).map(|index| line[index] && distance[index] <= slack),
            width,
            height,
        )
        .to_clusters(false)
        .iter()
        {
            if cluster.points.len() < crumb {
                continue;
            }

            for point in &cluster.points {
                let index = point.y as usize * width + point.x as usize;

                kept[index] = true;
                taken[index] = true;
            }
        }

        kept_by_owner.push(kept);
    }

    let mut rest: Vec<bool> = line
        .iter()
        .zip(&taken)
        .map(|(&on, &shared)| on && !shared)
        .collect();

    for cluster in binary(rest.iter().copied(), width, height)
        .to_clusters(false)
        .iter()
    {
        let indices: Vec<usize> = cluster
            .points
            .iter()
            .map(|point| point.y as usize * width + point.x as usize)
            .collect();
        let touching = |kept: &Vec<bool>| {
            indices
                .iter()
                .filter(|&&index| neighbors8(index, width, height).any(|next| kept[next]))
                .count()
        };
        let best = (0..kept_by_owner.len())
            .map(|owner| (owner, touching(&kept_by_owner[owner])))
            .filter(|&(_, count)| count > 0)
            .max_by_key(|&(_, count)| count);

        if let Some((owner, _)) = best {
            for &index in &indices {
                kept_by_owner[owner][index] = true;
                rest[index] = false;
            }
        }
    }

    let pieces = kept_by_owner
        .iter()
        .enumerate()
        .map(|(owner, kept)| {
            let share = grown(kept, owner as u16, entry, &owner_of, (width, height));

            trace(&share, (width, height), scale)
        })
        .collect();

    Ok(SharedOutline {
        pieces,
        rest: trace(&rest, (width, height), scale),
    })
}

fn slack(line: &[bool], width: usize, height: usize) -> u32 {
    let depth = inside_distance(line, width, height);
    let mut depths: Vec<f32> = depth
        .iter()
        .zip(line)
        .filter_map(|(&value, &on)| on.then_some(value))
        .collect();

    if depths.is_empty() {
        return 0;
    }

    depths.sort_by(f32::total_cmp);

    let half = depths[depths.len() * 9 / 10];

    (2.0 * half).ceil() as u32 + 1
}

fn along_line(
    entry: &TraceEntry,
    line: &[bool],
    owner_of: &[u16],
    owner: u16,
    (width, height): (usize, usize),
) -> Vec<u32> {
    let owns = |index: usize| {
        let label = entry.labels[index];

        label != NO_REGION && owner_of.get(label as usize) == Some(&owner)
    };
    let mut distance = vec![UNREACHED; line.len()];
    let mut queue = VecDeque::new();

    for index in 0..line.len() {
        if line[index] && neighbors8(index, width, height).any(owns) {
            distance[index] = 1;
            queue.push_back(index);
        }
    }

    while let Some(index) = queue.pop_front() {
        for next in neighbors8(index, width, height) {
            if line[next] && distance[next] == UNREACHED {
                distance[next] = distance[index] + 1;
                queue.push_back(next);
            }
        }
    }

    distance
}

fn grown(
    share: &[bool],
    owner: u16,
    entry: &TraceEntry,
    owner_of: &[u16],
    (width, height): (usize, usize),
) -> Vec<bool> {
    (0..share.len())
        .map(|index| {
            if share[index] {
                return true;
            }

            let label = entry.labels[index];
            let inside = label != NO_REGION && owner_of.get(label as usize) == Some(&owner);

            inside && neighbors8(index, width, height).any(|next| share[next])
        })
        .collect()
}

fn binary(pixels: impl Iterator<Item = bool>, width: usize, height: usize) -> BinaryImage {
    let mut image = BinaryImage::new_w_h(width, height);

    for (index, on) in pixels.enumerate() {
        if on {
            image.set_pixel(index % width, index / width, true);
        }
    }

    image
}

fn trace(mask: &[bool], (width, height): (usize, usize), scale: f64) -> Option<String> {
    let mut data = String::new();

    for cluster in binary(mask.iter().copied(), width, height)
        .to_clusters(false)
        .iter()
    {
        if cluster.points.len() < MIN_PIECE_PIXELS {
            continue;
        }

        let path = cluster.to_compound_path(
            PathSimplifyMode::Spline,
            CORNER_DEGREES.to_radians(),
            SEGMENT_LENGTH,
            MAX_ITERATIONS,
            SPLICE_DEGREES.to_radians(),
        );

        write_path(&mut data, &path, scale);
    }

    (!data.is_empty()).then_some(data)
}

fn write_path(data: &mut String, path: &CompoundPath, scale: f64) {
    let point = |x: f64, y: f64| format!("{} {}", number(x * scale), number(y * scale));

    for element in path.iter() {
        match element {
            CompoundPathElement::Spline(spline) => {
                let Some(first) = spline.points.first() else {
                    continue;
                };

                data.push('M');
                data.push_str(&point(first.x, first.y));

                for curve in spline.points[1..].chunks_exact(3) {
                    data.push('C');
                    data.push_str(
                        &[curve[0], curve[1], curve[2]]
                            .map(|p| point(p.x, p.y))
                            .join(" "),
                    );
                }

                data.push('Z');
            }
            CompoundPathElement::PathI32(polygon) => {
                for (index, p) in polygon.path.iter().enumerate() {
                    data.push(if index == 0 { 'M' } else { 'L' });
                    data.push_str(&point(f64::from(p.x), f64::from(p.y)));
                }

                data.push('Z');
            }
            CompoundPathElement::PathF64(polygon) => {
                for (index, p) in polygon.path.iter().enumerate() {
                    data.push(if index == 0 { 'M' } else { 'L' });
                    data.push_str(&point(p.x, p.y));
                }

                data.push('Z');
            }
        }
    }
}
