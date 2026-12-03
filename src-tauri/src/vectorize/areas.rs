use std::collections::{HashMap, HashSet};

use image::RgbaImage;
use visioncortex::Color;
use vtracer::ir::Paint;
use vtracer::{CancelToken, Clustering, Hierarchical, VectorDoc};

use super::distance::neighbors8;
use super::engine::{compose, segment};
use super::error::VectorizeError;
use super::graph::NO_REGION;
use super::jobs::checkpoint;
use super::lines::dilate;
use super::setup::TraceSetup;
use super::source::SourceImage;

const UNDER_LINES: usize = 2;

const NO_AREA: [u8; 3] = [255, 255, 255];

pub fn barrier(
    image: &SourceImage,
    line_labels: &[u32],
    (lines, speck): (&[bool], usize),
    closes: &[[f64; 4]],
) -> Vec<bool> {
    let (width, height) = (image.width() as usize, image.height() as usize);
    let solid = without_specks(lines, (width, height), speck);
    let mut barrier: Vec<bool> = (0..width * height)
        .map(|index| solid[index] || line_labels[index] != NO_REGION)
        .collect();

    for &[x1, y1, x2, y2] in closes {
        let (x1, y1, x2, y2) = (
            x1 / image.scale,
            y1 / image.scale,
            x2 / image.scale,
            y2 / image.scale,
        );
        let steps = ((x2 - x1).abs().max((y2 - y1).abs()).ceil() as usize).max(1);

        for step in 0..=steps {
            let t = step as f64 / steps as f64;
            let (x, y) = ((x1 + (x2 - x1) * t).round(), (y1 + (y2 - y1) * t).round());

            if x >= 0.0 && y >= 0.0 && (x as usize) < width && (y as usize) < height {
                barrier[y as usize * width + x as usize] = true;
            }
        }
    }

    dilate(&barrier, (width, height), 1)
}

fn without_specks(mask: &[bool], (width, height): (usize, usize), speck: usize) -> Vec<bool> {
    let mut kept = vec![false; mask.len()];
    let mut seen = vec![false; mask.len()];
    let mut stack = Vec::new();

    for start in 0..mask.len() {
        if !mask[start] || seen[start] {
            continue;
        }

        let mut piece = vec![start];

        seen[start] = true;
        stack.push(start);

        while let Some(index) = stack.pop() {
            for next in neighbors8(index, width, height) {
                if mask[next] && !seen[next] {
                    seen[next] = true;
                    piece.push(next);
                    stack.push(next);
                }
            }
        }

        if piece.len() >= speck {
            for index in piece {
                kept[index] = true;
            }
        }
    }

    kept
}

pub fn trace_areas(
    image: &SourceImage,
    barrier: &[bool],
    setup: &TraceSetup,
    cancel: &CancelToken,
) -> Result<VectorDoc, VectorizeError> {
    let (width, height) = (image.width() as usize, image.height() as usize);
    let paper: Vec<bool> = (0..width * height)
        .map(|index| image.is_opaque(index) && !barrier[index])
        .collect();

    checkpoint(cancel)?;

    let pieces = under_lines(image, &pieces(&paper, (width, height), setup));
    let mut mask = RgbaImage::from_pixel(
        image.width(),
        image.height(),
        image::Rgba([NO_AREA[0], NO_AREA[1], NO_AREA[2], 255]),
    );

    let mut colors = HashSet::new();

    for (index, &piece) in pieces.iter().enumerate() {
        let (x, y) = ((index % width) as u32, (index / width) as u32);

        if !image.is_opaque(index) {
            mask.put_pixel(x, y, image::Rgba([NO_AREA[0], NO_AREA[1], NO_AREA[2], 0]));
        } else if piece != NO_REGION {
            let [r, g, b] = piece_color(piece);

            colors.insert([r, g, b]);
            mask.put_pixel(x, y, image::Rgba([r, g, b, 255]));
        }
    }

    checkpoint(cancel)?;

    trace_marks(image, mask, &colors, setup, cancel)
}

fn trace_marks(
    image: &SourceImage,
    mask: RgbaImage,
    colors: &HashSet<[u8; 3]>,
    setup: &TraceSetup,
    cancel: &CancelToken,
) -> Result<VectorDoc, VectorizeError> {
    let mut config = setup.config.clone();

    config.clustering = Clustering::ColorCluster;
    config.hierarchical = Hierarchical::Cutout;
    config.color_precision = 8;
    config.layer_difference = 0;

    let marks_setup = TraceSetup { config };
    let segmentation = segment(
        &SourceImage {
            rgba: mask,
            ..image.clone()
        },
        &marks_setup,
        cancel,
    )?;
    let mut doc = compose(&segmentation, &marks_setup, cancel)?;
    doc.shapes.retain(|shape| {
        let color = shape.paint.color();

        colors.contains(&[color.r, color.g, color.b].map(snap))
    });

    Ok(doc)
}

const SCRAP_REACH: usize = 8;

fn pieces(paper: &[bool], (width, height): (usize, usize), setup: &TraceSetup) -> Vec<u32> {
    let mut pieces = components(paper, width, height);
    let mut scraps: HashMap<u32, Vec<usize>> = HashMap::new();

    for (index, &piece) in pieces.iter().enumerate() {
        if piece != NO_REGION {
            scraps.entry(piece).or_default().push(index);
        }
    }

    let speck = setup.config.filter_speckle * setup.config.filter_speckle;

    scraps.retain(|_, pixels| pixels.len() < speck);

    let mut order: Vec<u32> = scraps.keys().copied().collect();

    order.sort_unstable();

    for scrap in order {
        let mut seen: HashSet<usize> = scraps[&scrap].iter().copied().collect();
        let mut front = scraps[&scrap].clone();
        let mut bridge = Vec::new();
        let mut met: HashMap<u32, usize> = HashMap::new();

        for _ in 0..SCRAP_REACH {
            let mut next = Vec::new();

            for &index in &front {
                for neighbor in neighbors8(index, width, height) {
                    if !seen.insert(neighbor) {
                        continue;
                    }

                    let piece = pieces[neighbor];

                    if piece != NO_REGION && piece != scrap && !scraps.contains_key(&piece) {
                        *met.entry(piece).or_default() += 1;
                    } else if piece == NO_REGION && !paper[neighbor] {
                        next.push(neighbor);
                    }
                }
            }

            if !met.is_empty() {
                break;
            }

            bridge.extend_from_slice(&next);
            front = next;
        }

        let Some(owner) = met
            .into_iter()
            .max_by_key(|&(piece, count)| (count, std::cmp::Reverse(piece)))
            .map(|(piece, _)| piece)
        else {
            continue;
        };

        for index in scraps[&scrap].iter().chain(&bridge) {
            pieces[*index] = owner;
        }
    }

    pieces
}

fn components(paper: &[bool], width: usize, height: usize) -> Vec<u32> {
    let mut labels = vec![NO_REGION; paper.len()];
    let mut next = 0u32;
    let mut stack = Vec::new();

    for start in 0..paper.len() {
        if !paper[start] || labels[start] != NO_REGION {
            continue;
        }

        labels[start] = next;
        stack.push(start);

        while let Some(index) = stack.pop() {
            let (x, y) = (index % width, index / width);
            let around = [
                (x > 0).then(|| index - 1),
                (x + 1 < width).then(|| index + 1),
                (y > 0).then(|| index - width),
                (y + 1 < height).then(|| index + width),
            ];

            for neighbor in around.into_iter().flatten() {
                if paper[neighbor] && labels[neighbor] == NO_REGION {
                    labels[neighbor] = next;
                    stack.push(neighbor);
                }
            }
        }

        next += 1;
    }

    labels
}

fn under_lines(image: &SourceImage, pieces: &[u32]) -> Vec<u32> {
    let (width, height) = (image.width() as usize, image.height() as usize);
    let near = grow(pieces, (width, height, UNDER_LINES), |index, _| {
        image.is_opaque(index)
    });
    let clear: Vec<bool> = (0..width * height)
        .map(|index| !image.is_opaque(index))
        .collect();
    let near_clear = dilate(&clear, (width, height), UNDER_LINES + 1);

    grow(&near, (width, height, usize::MAX), |index, _| {
        !near_clear[index]
    })
}

fn grow(
    pieces: &[u32],
    (width, height, steps): (usize, usize, usize),
    room: impl Fn(usize, u32) -> bool,
) -> Vec<u32> {
    let mut grown = pieces.to_vec();
    let mut front: Vec<usize> = (0..pieces.len())
        .filter(|&index| pieces[index] != NO_REGION)
        .collect();

    for _ in 0..steps {
        if front.is_empty() {
            break;
        }

        let mut next = Vec::new();

        for &index in &front {
            let (x, y) = (index % width, index / width);
            let around = [
                (x > 0).then(|| index - 1),
                (x + 1 < width).then(|| index + 1),
                (y > 0).then(|| index - width),
                (y + 1 < height).then(|| index + width),
            ];

            for neighbor in around.into_iter().flatten() {
                if grown[neighbor] == NO_REGION && room(neighbor, grown[index]) {
                    grown[neighbor] = grown[index];
                    next.push(neighbor);
                }
            }
        }

        front = next;
    }

    grown
}

const MARK_STEP: u32 = 32;

const MARK_LEVELS: u32 = 7;

fn piece_color(piece: u32) -> [u8; 3] {
    let index = piece.wrapping_mul(97) % (MARK_LEVELS * MARK_LEVELS * MARK_LEVELS);
    let level = |value: u32| (value * MARK_STEP) as u8;

    [
        level(index / (MARK_LEVELS * MARK_LEVELS)),
        level(index / MARK_LEVELS % MARK_LEVELS),
        level(index % MARK_LEVELS),
    ]
}

fn snap(channel: u8) -> u8 {
    ((u32::from(channel) + MARK_STEP / 2) / MARK_STEP * MARK_STEP).min(255) as u8
}

pub fn dominant_colors(image: &SourceImage, labels: &[u32], count: usize) -> Vec<Option<String>> {
    let mut buckets: Vec<HashMap<u16, (u64, [u64; 3])>> = vec![HashMap::new(); count];
    let pixels = image.rgba.as_raw();

    for (index, &label) in labels.iter().enumerate() {
        let Some(bucket) = buckets.get_mut(label as usize) else {
            continue;
        };
        let [r, g, b] = [
            pixels[index * 4],
            pixels[index * 4 + 1],
            pixels[index * 4 + 2],
        ];
        let key = (u16::from(r >> 3) << 10) | (u16::from(g >> 3) << 5) | u16::from(b >> 3);
        let entry = bucket.entry(key).or_insert((0, [0; 3]));

        entry.0 += 1;
        entry.1[0] += u64::from(r);
        entry.1[1] += u64::from(g);
        entry.1[2] += u64::from(b);
    }

    buckets
        .into_iter()
        .map(|bucket| {
            bucket
                .into_values()
                .max_by_key(|(count, _)| *count)
                .map(|(count, sum)| {
                    format!(
                        "#{:02x}{:02x}{:02x}",
                        sum[0] / count,
                        sum[1] / count,
                        sum[2] / count
                    )
                })
        })
        .collect()
}

pub fn as_paper(doc: &mut VectorDoc) {
    for shape in &mut doc.shapes {
        shape.paint = Paint::Solid(Color::new(255, 255, 255));
    }
}
