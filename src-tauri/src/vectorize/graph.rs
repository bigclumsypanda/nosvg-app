use std::collections::{BTreeMap, BTreeSet};

use resvg::tiny_skia::{FillRule, Mask, Path, PathBuilder, Transform};
use vtracer::ir::{MultiPath, PathCmd};
use vtracer::{CancelToken, VectorDoc};

use super::color::hex;
use super::distance::chamfer;
use super::error::VectorizeError;
use super::jobs::checkpoint;
use super::limits::SMALL_REGION_PCT;
use super::types::{RegionInfo, SmallSummary};

const OVER_PIXELS: usize = 64;
const OVER_SHARE: f64 = 0.02;

pub const NO_REGION: u32 = u32::MAX;

const BORDER_BAND: usize = 2;

const PARENT_SHARE: f64 = 0.95;

pub struct RegionGraph {
    pub regions: Vec<RegionInfo>,
    pub visible: Vec<usize>,
    pub labels: Vec<u32>,
    pub small: SmallSummary,
}

struct Piece {
    id: String,
    color: String,
    outlines: Vec<Path>,
    holes: u32,
}

struct Coverage {
    beneath: BTreeMap<u32, usize>,
    covered: usize,
    bounds: Option<[f64; 4]>,
}

pub struct Canvas<'a> {
    pub width: usize,
    pub height: usize,
    pub opaque: &'a dyn Fn(usize) -> bool,
    pub scale: f64,
}

impl RegionGraph {
    pub fn build(
        doc: &VectorDoc,
        canvas: &Canvas<'_>,
        cancel: &CancelToken,
    ) -> Result<Self, VectorizeError> {
        let pieces: Vec<Piece> = doc
            .shapes
            .iter()
            .enumerate()
            .map(|(z, shape)| Piece {
                id: region_id(z as u32),
                color: hex(shape.paint.color()),
                outlines: skia_path(&shape.path).into_iter().collect(),
                holes: shape.path.subpaths.len().saturating_sub(1) as u32,
            })
            .collect();
        let mut labels = vec![NO_REGION; canvas.width * canvas.height];
        let mut under = vec![NO_REGION; canvas.width * canvas.height];
        let mut coverages = Vec::with_capacity(pieces.len());

        for (z, piece) in pieces.iter().enumerate() {
            checkpoint(cancel)?;
            coverages.push(paint(
                &piece.outlines,
                z as u32,
                (&mut labels, &mut under),
                canvas,
            ));
        }

        checkpoint(cancel)?;

        Ok(Self::measure(pieces, &coverages, (labels, &under), canvas))
    }

    fn measure(
        pieces: Vec<Piece>,
        coverages: &[Coverage],
        (labels, under): (Vec<u32>, &[u32]),
        canvas: &Canvas<'_>,
    ) -> Self {
        let (width, height) = (canvas.width, canvas.height);
        let mut visible = vec![0usize; pieces.len()];
        let mut hides: Vec<BTreeMap<u32, usize>> = vec![BTreeMap::new(); pieces.len()];

        for (index, &label) in labels.iter().enumerate() {
            if label != NO_REGION {
                visible[label as usize] += 1;

                if under[index] != NO_REGION {
                    *hides[label as usize].entry(under[index]).or_default() += 1;
                }
            }
        }

        let bounds: Vec<[f64; 4]> = coverages
            .iter()
            .map(|coverage| coverage.bounds.unwrap_or([0.0, 0.0, 0.0, 0.0]))
            .collect();
        let neighbors = neighbors(&labels, width, height);
        let label_points = label_points(&labels, width, height, &bounds);
        let total = (width * height).max(1) as f64;
        let ids: Vec<String> = pieces.iter().map(|piece| piece.id.clone()).collect();
        let sits_on: Vec<Option<u32>> = coverages.iter().map(sits_on).collect();
        let background = background(&labels, width, height, pieces.len());
        let mut regions = Vec::with_capacity(pieces.len());

        for (z, piece) in pieces.into_iter().enumerate() {
            let area_pct = round2(visible[z] as f64 / total * 100.0);
            let near: Vec<u32> = neighbors
                .get(&(z as u32))
                .map(|set| set.iter().copied().collect())
                .unwrap_or_default();
            let [x, y, w, h] = bounds[z];
            let point = label_points[z].unwrap_or([x + w / 2.0, y + h / 2.0]);

            regions.push(RegionInfo {
                id: piece.id,
                color: piece.color,
                area_pct,
                bbox: bounds[z].map(|value| round2(value * canvas.scale)),
                label_point: point.map(|value| round2(value * canvas.scale)),
                holes: piece.holes,
                parent: sits_on[z]
                    .or_else(|| enclosed_by(&near, &visible, z))
                    .map(|other| ids[other as usize].clone()),
                neighbors: near
                    .iter()
                    .map(|&other| ids[other as usize].clone())
                    .collect(),
                over: hides[z]
                    .iter()
                    .filter(|&(&label, &count)| {
                        label != z as u32
                            && (count >= OVER_PIXELS
                                || count as f64 >= visible[z] as f64 * OVER_SHARE)
                    })
                    .map(|(&label, _)| ids[label as usize].clone())
                    .collect(),
                z: z as u32,
                small: area_pct < SMALL_REGION_PCT,
                background: background == Some(z),
                area: false,
                shows: None,
                fit: None,
                same: None,
            });
        }

        let small_regions: Vec<&RegionInfo> =
            regions.iter().filter(|region| region.small).collect();
        let small = SmallSummary {
            count: small_regions.len() as u32,
            area_pct: round2(small_regions.iter().map(|region| region.area_pct).sum()),
        };

        Self {
            regions,
            visible,
            labels,
            small,
        }
    }
}

fn region_id(z: u32) -> String {
    format!("r{z}")
}

fn paint(
    outlines: &[Path],
    z: u32,
    (labels, under): (&mut [u32], &mut [u32]),
    canvas: &Canvas<'_>,
) -> Coverage {
    let mut coverage = Coverage {
        beneath: BTreeMap::new(),
        covered: 0,
        bounds: None,
    };

    for outline in outlines {
        paint_outline(outline, z, (labels, under), canvas, &mut coverage);
    }

    coverage
}

fn paint_outline(
    outline: &Path,
    z: u32,
    (labels, under): (&mut [u32], &mut [u32]),
    canvas: &Canvas<'_>,
    coverage: &mut Coverage,
) {
    let (width, height) = (canvas.width, canvas.height);
    let rect = outline
        .compute_tight_bounds()
        .unwrap_or_else(|| outline.bounds());
    let found = [
        f64::from(rect.left()),
        f64::from(rect.top()),
        f64::from(rect.width()),
        f64::from(rect.height()),
    ];

    coverage.bounds = Some(coverage.bounds.map_or(found, |known| union(known, found)));

    let x0 = (rect.left().floor().max(0.0) as usize).min(width);
    let y0 = (rect.top().floor().max(0.0) as usize).min(height);
    let x1 = (rect.right().ceil().max(0.0) as usize).min(width);
    let y1 = (rect.bottom().ceil().max(0.0) as usize).min(height);

    let Some(mut mask) = Mask::new((x1 - x0) as u32, (y1 - y0) as u32) else {
        return;
    };

    mask.fill_path(
        outline,
        FillRule::Winding,
        true,
        Transform::from_translate(-(x0 as f32), -(y0 as f32)),
    );

    let mask_width = x1 - x0;

    for (offset, &value) in mask.data().iter().enumerate() {
        let index = (y0 + offset / mask_width) * width + x0 + offset % mask_width;

        if value < 128 || !(canvas.opaque)(index) || labels[index] == z {
            continue;
        }

        coverage.covered += 1;
        *coverage.beneath.entry(labels[index]).or_default() += 1;
        under[index] = labels[index];
        labels[index] = z;
    }
}

fn union(a: [f64; 4], b: [f64; 4]) -> [f64; 4] {
    let (x0, y0) = (a[0].min(b[0]), a[1].min(b[1]));
    let (x1, y1) = (
        (a[0] + a[2]).max(b[0] + b[2]),
        (a[1] + a[3]).max(b[1] + b[3]),
    );

    [x0, y0, x1 - x0, y1 - y0]
}

pub(super) fn skia_path(path: &MultiPath) -> Option<Path> {
    let mut builder = PathBuilder::new();

    for subpath in &path.subpaths {
        for command in &subpath.commands {
            match command {
                PathCmd::MoveTo(p) => builder.move_to(p.x as f32, p.y as f32),
                PathCmd::LineTo(p) => builder.line_to(p.x as f32, p.y as f32),
                PathCmd::CubicTo(a, b, p) => builder.cubic_to(
                    a.x as f32, a.y as f32, b.x as f32, b.y as f32, p.x as f32, p.y as f32,
                ),
                PathCmd::Close => builder.close(),
            }
        }
    }

    builder.finish()
}

fn background(labels: &[u32], width: usize, height: usize, count: usize) -> Option<usize> {
    let mut on_border = vec![0usize; count];
    let mut border = 0usize;

    for y in 0..height {
        for x in 0..width {
            let edge = x < BORDER_BAND
                || y < BORDER_BAND
                || x + BORDER_BAND >= width
                || y + BORDER_BAND >= height;

            if !edge {
                continue;
            }

            border += 1;

            if let Some(slot) = on_border.get_mut(labels[y * width + x] as usize) {
                *slot += 1;
            }
        }
    }

    on_border
        .iter()
        .enumerate()
        .max_by_key(|&(z, &count)| (count, std::cmp::Reverse(z)))
        .filter(|&(_, &count)| border > 0 && count * 2 >= border)
        .map(|(z, _)| z)
}

fn sits_on(coverage: &Coverage) -> Option<u32> {
    coverage
        .beneath
        .iter()
        .filter(|(&label, _)| label != NO_REGION)
        .max_by_key(|(&label, &count)| (count, std::cmp::Reverse(label)))
        .filter(|(_, &count)| {
            coverage.covered > 0 && count as f64 / coverage.covered as f64 >= PARENT_SHARE
        })
        .map(|(&label, _)| label)
}

fn enclosed_by(neighbors: &[u32], visible: &[usize], z: usize) -> Option<u32> {
    (neighbors.len() == 1 && visible[neighbors[0] as usize] > visible[z]).then(|| neighbors[0])
}

fn neighbors(labels: &[u32], width: usize, height: usize) -> BTreeMap<u32, BTreeSet<u32>> {
    let mut pairs: BTreeMap<u32, BTreeSet<u32>> = BTreeMap::new();
    let mut link = |a: u32, b: u32| {
        if a != b && a != NO_REGION && b != NO_REGION {
            pairs.entry(a).or_default().insert(b);
            pairs.entry(b).or_default().insert(a);
        }
    };

    for y in 0..height {
        for x in 0..width {
            let here = labels[y * width + x];

            if x + 1 < width {
                link(here, labels[y * width + x + 1]);
            }

            if y + 1 < height {
                link(here, labels[(y + 1) * width + x]);
            }
        }
    }

    pairs
}

fn label_points(
    labels: &[u32],
    width: usize,
    height: usize,
    bounds: &[[f64; 4]],
) -> Vec<Option<[f64; 2]>> {
    const FAR: u32 = u32::MAX / 2;

    let mut distance = vec![FAR; labels.len()];

    for y in 0..height {
        for x in 0..width {
            let index = y * width + x;
            let label = labels[index];
            let edge = x == 0
                || y == 0
                || x + 1 == width
                || y + 1 == height
                || labels[index - 1] != label
                || labels[index + 1] != label
                || labels[index - width] != label
                || labels[index + width] != label;

            if edge {
                distance[index] = 0;
            }
        }
    }

    chamfer(&mut distance, width, height);

    let centers: Vec<(f64, f64)> = bounds
        .iter()
        .map(|[x, y, w, h]| (x + w / 2.0, y + h / 2.0))
        .collect();
    let off_center = |index: usize, (cx, cy): (f64, f64)| {
        ((index % width) as f64 + 0.5 - cx).hypot((index / width) as f64 + 0.5 - cy)
    };
    let mut best: Vec<Option<(u32, f64, usize)>> = vec![None; bounds.len()];

    for (index, &label) in labels.iter().enumerate() {
        if label == NO_REGION {
            continue;
        }

        let away = off_center(index, centers[label as usize]);
        let slot = &mut best[label as usize];
        let better = slot.is_none_or(|(depth, current, _)| {
            distance[index] > depth || (distance[index] == depth && away < current)
        });

        if better {
            *slot = Some((distance[index], away, index));
        }
    }

    best.into_iter()
        .map(|found| {
            found.map(|(_, _, index)| [(index % width) as f64 + 0.5, (index / width) as f64 + 0.5])
        })
        .collect()
}

fn round2(value: f64) -> f64 {
    (value * 100.0).round() / 100.0
}
