use vtracer::CancelToken;

use super::closes::CloseField;
use super::distance::{inside_distance, neighbors8};
use super::error::VectorizeError;
use super::graph::NO_REGION;
use super::jobs::checkpoint;
use super::types::RegionInfo;

const MIN_RUN: usize = 12;

const AROUND: i64 = 3;

const MAX_ENDS: usize = 24;

const MAX_BACKGROUND_TRIES: usize = 24;

pub struct OpenEnds {
    pub ends: Vec<[f64; 2]>,
    pub closes: Vec<[f64; 4]>,
}

pub fn open_ends(
    (labels, barrier): (&[u32], &[bool]),
    regions: &[RegionInfo],
    (width, height): (usize, usize),
    scale: f64,
    cancel: &CancelToken,
) -> Result<OpenEnds, VectorizeError> {
    let is_line = |label: u32| {
        label != NO_REGION
            && regions
                .get(label as usize)
                .is_some_and(|region| !region.area)
    };
    let line: Vec<bool> = labels.iter().map(|&label| is_line(label)).collect();
    let depth = inside_distance(&line, width, height);
    let mut skeleton = line.clone();

    zhang_suen(&mut skeleton, (width, height), cancel)?;

    let degree = |index: usize, mask: &[bool]| {
        neighbors8(index, width, height)
            .filter(|&next| mask[next])
            .count()
    };
    let is_area: Vec<bool> = regions.iter().map(|region| region.area).collect();
    let field = CloseField {
        labels,
        is_area: &is_area,
        line: barrier,
        size: (width, height),
    };
    let mut found: Vec<(usize, u32, bool, [f64; 2])> = Vec::new();

    for index in 0..skeleton.len() {
        if !skeleton[index] || degree(index, &skeleton) != 1 {
            continue;
        }

        let Some(back) = run_back(index, &skeleton, (width, height)) else {
            continue;
        };
        let reach = depth[index].ceil() as i64 + AROUND;

        if let Some((area, background)) =
            inside_area(index, reach, labels, regions, (width, height))
        {
            let (dx, dy) = (
                (index % width) as f64 - (back % width) as f64,
                (index / width) as f64 - (back / width) as f64,
            );
            let length = dx.hypot(dy).max(1.0);

            found.push((index, area, background, [dx / length, dy / length]));
        }
    }

    found.sort_by_key(|&(index, _, _, _)| (index / width, index % width));

    let source = |value: f64| (value * scale).round();
    let mut ends = Vec::new();
    let mut closes = Vec::new();
    let mut background_tries = 0;

    for &(index, area, background, direction) in &found {
        if ends.len() >= MAX_ENDS {
            break;
        }

        if background {
            if background_tries >= MAX_BACKGROUND_TRIES {
                continue;
            }

            background_tries += 1;
        }

        checkpoint(cancel)?;

        let suggested = field.suggest(
            index,
            direction,
            f64::from(depth[index]),
            (area, background),
        );

        if background && suggested.is_none() {
            continue;
        }

        ends.push([
            source((index % width) as f64),
            source((index / width) as f64),
        ]);

        if let Some([x1, y1, x2, y2]) = suggested {
            let close = [source(x1), source(y1), source(x2), source(y2)];

            if !closes.contains(&close) {
                closes.push(close);
            }
        }
    }

    Ok(OpenEnds { ends, closes })
}

fn run_back(start: usize, skeleton: &[bool], (width, height): (usize, usize)) -> Option<usize> {
    let (mut previous, mut current) = (usize::MAX, start);

    for _ in 0..MIN_RUN {
        let next: Vec<usize> = neighbors8(current, width, height)
            .filter(|&candidate| skeleton[candidate] && candidate != previous)
            .collect();

        if next.len() != 1 {
            return None;
        }

        previous = current;
        current = next[0];
    }

    Some(current)
}

fn inside_area(
    index: usize,
    reach: i64,
    labels: &[u32],
    regions: &[RegionInfo],
    (width, height): (usize, usize),
) -> Option<(u32, bool)> {
    let (x, y) = ((index % width) as i64, (index / width) as i64);
    let mut found: Option<u32> = None;

    for dy in -reach..=reach {
        for dx in -reach..=reach {
            let (nx, ny) = (x + dx, y + dy);

            if nx < 0 || ny < 0 || nx >= width as i64 || ny >= height as i64 {
                return None;
            }

            let label = labels[ny as usize * width + nx as usize];
            let Some(region) = regions.get(label as usize) else {
                continue;
            };

            if !region.area {
                continue;
            }

            if found.is_some_and(|known| known != label) {
                return None;
            }

            found = Some(label);
        }
    }

    found.map(|area| (area, regions[area as usize].background))
}

fn zhang_suen(
    mask: &mut [bool],
    (width, height): (usize, usize),
    cancel: &CancelToken,
) -> Result<(), VectorizeError> {
    let mut changed = true;
    let mut remove = Vec::new();

    while changed {
        checkpoint(cancel)?;
        changed = false;

        for step in 0..2 {
            remove.clear();

            for y in 1..height.saturating_sub(1) {
                for x in 1..width.saturating_sub(1) {
                    let index = y * width + x;

                    if mask[index] && removable(mask, width, x, y, step) {
                        remove.push(index);
                    }
                }
            }

            changed |= !remove.is_empty();

            for &index in &remove {
                mask[index] = false;
            }
        }
    }

    Ok(())
}

fn removable(mask: &[bool], width: usize, x: usize, y: usize, step: usize) -> bool {
    let at = |dx: i64, dy: i64| mask[((y as i64 + dy) as usize) * width + (x as i64 + dx) as usize];
    let p = [
        at(0, -1),
        at(1, -1),
        at(1, 0),
        at(1, 1),
        at(0, 1),
        at(-1, 1),
        at(-1, 0),
        at(-1, -1),
    ];
    let count = p.iter().filter(|&&on| on).count();
    let transitions = (0..8).filter(|&i| !p[i] && p[(i + 1) % 8]).count();

    if !(2..=6).contains(&count) || transitions != 1 {
        return false;
    }

    let (p2, p4, p6, p8) = (p[0], p[2], p[4], p[6]);

    if step == 0 {
        !(p4 && p6 && (p2 || p8))
    } else {
        !(p2 && p8 && (p4 || p6))
    }
}
