use std::collections::HashMap;
use std::io::Cursor;

use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine as _;
use image::imageops::FilterType;
use image::{GrayImage, ImageFormat, ImageReader, Limits, Luma, Rgba, RgbaImage};
use image_compare::Algorithm;
use visioncortex::Color;
use vtracer::CancelToken;

use super::analysis::TraceEntry;
use palette::Lab;

use super::color::{delta_e, lab};
use super::error::VectorizeError;
use super::graph::NO_REGION;
use super::jobs::checkpoint;
use super::limits::{MAX_COLOR_SAMPLES, PREVIEW_MAX_SIDE, WORST_REGIONS};
use super::raster::encode_png;
use super::source::SourceImage;
use super::types::{CompareResult, RegionScore};

const HEAT_FULL: f32 = 25.0;

const UNMATCHED_DISTANCE: f32 = 9.0 * 48.0 * 48.0;

const BLEND_CANDIDATES: usize = 8;

const CHANNEL_WEIGHTS: [f32; 3] = [std::f32::consts::SQRT_2, 2.0, 1.732_050_8];

const SAME_PAINT_DELTA: f32 = 2.5;

const UNMATCHED: u16 = u16::MAX;

const EMPTY_ALPHA: u8 = 16;

const ROW_BATCH: usize = 64;

pub fn compare(
    entry: &TraceEntry,
    rendered_png: &[u8],
    heatmap: bool,
    cancel: &CancelToken,
) -> Result<CompareResult, VectorizeError> {
    checkpoint(cancel)?;

    let rendered = rendered_at(&entry.image, rendered_png)?;
    let kept = without_dropped_background(entry, &rendered);
    let source = kept.as_ref().unwrap_or(&entry.image.rgba);

    checkpoint(cancel)?;

    let ssim = image_compare::gray_similarity_structure(
        &Algorithm::MSSIMSimple,
        &on_white(source),
        &on_white(&rendered),
    )
    .map_err(|error| VectorizeError::Failed(format!("comparison failed: {error}")))?
    .score;

    checkpoint(cancel)?;

    let palette = Palette::of(entry);
    let painted = palette.classify(&rendered, cancel)?;
    let boxes = bounds(
        &entry.labels,
        entry.image.width() as usize,
        palette.of_region.len(),
    );
    let mut regions = Vec::with_capacity(palette.of_region.len());

    for (z, region) in entry.result.regions.iter().enumerate() {
        checkpoint(cancel)?;

        let (iou, delta) = match boxes[z] {
            Some(found) => score(entry, &rendered, (&palette, &painted), (z as u32, found)),
            None => (1.0, 0.0),
        };

        regions.push(RegionScore {
            id: region.id.clone(),
            iou: round3(iou),
            delta_e: round3(delta),
        });
    }

    let mut ranked: Vec<(&RegionScore, bool)> = regions
        .iter()
        .zip(&entry.result.regions)
        .map(|(score, region)| (score, region.small))
        .collect();
    ranked.sort_by(|(left, _), (right, _)| {
        left.iou
            .total_cmp(&right.iou)
            .then_with(|| right.delta_e.total_cmp(&left.delta_e))
    });

    let worst = ranked
        .iter()
        .filter(|(_, small)| !small)
        .take(WORST_REGIONS)
        .map(|(score, _)| score.id.clone())
        .collect();
    let heatmap_png_base64 = if heatmap {
        checkpoint(cancel)?;
        Some(BASE64_STANDARD.encode(heat(source, &rendered)?))
    } else {
        None
    };

    checkpoint(cancel)?;

    Ok(CompareResult {
        ssim: round3(ssim),
        regions,
        worst,
        heatmap_png_base64,
    })
}

fn without_dropped_background(entry: &TraceEntry, rendered: &RgbaImage) -> Option<RgbaImage> {
    let background = entry
        .result
        .regions
        .iter()
        .position(|region| region.background)? as u32;
    let mut source = entry.image.rgba.clone();
    let mut dropped = false;

    for ((pixel, shown), &label) in source
        .pixels_mut()
        .zip(rendered.pixels())
        .zip(&entry.labels)
    {
        if label == background && shown[3] < EMPTY_ALPHA && pixel[3] > 0 {
            pixel[3] = 0;
            dropped = true;
        }
    }

    dropped.then_some(source)
}

fn rendered_at(image: &SourceImage, png: &[u8]) -> Result<RgbaImage, VectorizeError> {
    let unreadable = |error: image::ImageError| {
        VectorizeError::Input(format!(
            "the rendered picture is not a readable PNG: {error}"
        ))
    };
    let reader = || ImageReader::with_format(Cursor::new(png), ImageFormat::Png);
    let (width, height) = reader().into_dimensions().map_err(unreadable)?;
    let source = (image.source_width, image.source_height);
    let analysis = (image.width(), image.height());

    if (width, height) != source && (width, height) != analysis {
        return Err(VectorizeError::Input(format!(
            "the rendered picture is {width}×{height}; render it at the source size, {}×{}",
            source.0, source.1
        )));
    }

    let mut decoder = reader();
    let mut limits = Limits::default();
    limits.max_image_width = Some(width);
    limits.max_image_height = Some(height);
    decoder.limits(limits);

    let decoded = decoder.decode().map_err(unreadable)?.into_rgba8();

    if decoded.dimensions() == analysis {
        return Ok(decoded);
    }

    Ok(image::imageops::resize(
        &decoded,
        analysis.0,
        analysis.1,
        FilterType::Triangle,
    ))
}

struct Palette {
    colors: Vec<[f32; 3]>,
    of_region: Vec<u16>,
}

impl Palette {
    fn of(entry: &TraceEntry) -> Self {
        let mut colors: Vec<[f32; 3]> = Vec::new();
        let mut of_region = Vec::with_capacity(entry.result.regions.len());

        let mut paints: Vec<(Lab, u16)> = Vec::new();

        for region in &entry.result.regions {
            let rgb = parse_hex(region.shows.as_deref().unwrap_or(&region.color));
            let near = lab(color(rgb));
            let color = weighted(rgb);
            let same = paints
                .iter()
                .find(|(known, _)| delta_e(*known, near) <= SAME_PAINT_DELTA)
                .map(|&(_, index)| index);
            let index = match same.or_else(|| {
                colors
                    .iter()
                    .position(|&known| known == color)
                    .map(|index| index as u16)
            }) {
                Some(index) => index,
                None => {
                    colors.push(color);
                    (colors.len() - 1) as u16
                }
            };

            if same.is_none() {
                paints.push((near, index));
            }

            of_region.push(index);
        }

        Self { colors, of_region }
    }

    fn classify(
        &self,
        rendered: &RgbaImage,
        cancel: &CancelToken,
    ) -> Result<Vec<u16>, VectorizeError> {
        let mut known: HashMap<[u8; 3], u16> = HashMap::new();
        let width = rendered.width() as usize;
        let mut painted = Vec::with_capacity(rendered.as_raw().len() / 4);

        for (row, pixels) in rendered.as_raw().chunks(width * 4).enumerate() {
            if row.is_multiple_of(ROW_BATCH) {
                checkpoint(cancel)?;
            }

            for pixel in pixels.chunks_exact(4) {
                if pixel[3] < 128 {
                    painted.push(UNMATCHED);
                    continue;
                }

                let color = [pixel[0], pixel[1], pixel[2]];

                painted.push(*known.entry(color).or_insert_with(|| self.owner(color)));
            }
        }

        Ok(painted)
    }

    fn owner(&self, color: [u8; 3]) -> u16 {
        let pixel = weighted(color);
        let mut nearest: Vec<(usize, f32)> = self
            .colors
            .iter()
            .enumerate()
            .map(|(index, &candidate)| (index, squared(sub(pixel, candidate))))
            .collect();

        nearest.sort_by(|a, b| a.1.total_cmp(&b.1).then(a.0.cmp(&b.0)));
        nearest.truncate(BLEND_CANDIDATES);

        let Some(&(first, first_distance)) = nearest.first() else {
            return UNMATCHED;
        };
        let mut best = (first, first_distance);

        for (i, &(a, _)) in nearest.iter().enumerate() {
            for &(b, _) in &nearest[i + 1..] {
                let (share, residual) = unmix(pixel, self.colors[a], self.colors[b]);

                if residual < best.1 {
                    best = (if share >= 0.5 { a } else { b }, residual);
                }
            }
        }

        if best.1 > UNMATCHED_DISTANCE {
            return UNMATCHED;
        }

        best.0 as u16
    }
}

fn unmix(pixel: [f32; 3], a: [f32; 3], b: [f32; 3]) -> (f32, f32) {
    let axis = sub(a, b);
    let length = squared(axis);

    if length == 0.0 {
        return (1.0, squared(sub(pixel, a)));
    }

    let offset = sub(pixel, b);
    let share = ((offset[0] * axis[0] + offset[1] * axis[1] + offset[2] * axis[2]) / length)
        .clamp(0.0, 1.0);
    let blend = [0, 1, 2].map(|k| b[k] + axis[k] * share);

    (share, squared(sub(pixel, blend)))
}

fn weighted(color: [u8; 3]) -> [f32; 3] {
    [0, 1, 2].map(|k| f32::from(color[k]) * CHANNEL_WEIGHTS[k])
}

fn sub(a: [f32; 3], b: [f32; 3]) -> [f32; 3] {
    [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
}

fn squared(v: [f32; 3]) -> f32 {
    v[0] * v[0] + v[1] * v[1] + v[2] * v[2]
}

fn on_white(image: &RgbaImage) -> GrayImage {
    GrayImage::from_fn(image.width(), image.height(), |x, y| {
        let [r, g, b] = blend(*image.get_pixel(x, y));

        Luma([((u32::from(r) * 299 + u32::from(g) * 587 + u32::from(b) * 114) / 1000) as u8])
    })
}

fn blend(pixel: Rgba<u8>) -> [u8; 3] {
    let alpha = u32::from(pixel[3]);
    let channel = |value: u8| ((u32::from(value) * alpha + 255 * (255 - alpha)) / 255) as u8;

    [channel(pixel[0]), channel(pixel[1]), channel(pixel[2])]
}

fn score(
    entry: &TraceEntry,
    rendered: &RgbaImage,
    (palette, painted): (&Palette, &[u16]),
    (z, (x0, y0, x1, y1)): (u32, PixelBox),
) -> (f64, f64) {
    let width = entry.image.width() as usize;
    let height = entry.image.height() as usize;
    let labels = &entry.labels;
    let own = palette.of_region[z as usize];
    let margin = ((x1 - x0).max(y1 - y0) / 10).max(2);
    let (x0, y0) = (x0.saturating_sub(margin), y0.saturating_sub(margin));
    let (x1, y1) = ((x1 + margin).min(width - 1), (y1 + margin).min(height - 1));

    let (mut both, mut either) = (0u64, 0u64);
    let (mut delta_sum, mut delta_count) = (0f64, 0u64);
    let area = (x1 - x0 + 1) * (y1 - y0 + 1);
    let stride = area.div_ceil(MAX_COLOR_SAMPLES).max(1);

    for (step, (x, y)) in (y0..=y1)
        .flat_map(|y| (x0..=x1).map(move |x| (x, y)))
        .enumerate()
    {
        let index = y * width + x;
        let label = labels[index];
        let expected = label != NO_REGION && palette.of_region[label as usize] == own;
        let is_painted = painted[index] == own;

        both += u64::from(expected && is_painted);
        either += u64::from(expected || is_painted);

        if label == z && step % stride == 0 {
            let source = blend(*entry.image.rgba.get_pixel(x as u32, y as u32));
            let pixel = *rendered.get_pixel(x as u32, y as u32);
            delta_sum += f64::from(delta_e(lab(color(source)), lab(color(blend(pixel)))));
            delta_count += 1;
        }
    }

    let iou = if either == 0 {
        1.0
    } else {
        both as f64 / either as f64
    };
    let delta = if delta_count == 0 {
        0.0
    } else {
        delta_sum / delta_count as f64
    };

    (iou, delta)
}

type PixelBox = (usize, usize, usize, usize);

fn bounds(labels: &[u32], width: usize, count: usize) -> Vec<Option<PixelBox>> {
    let mut boxes: Vec<Option<PixelBox>> = vec![None; count];

    for (index, &label) in labels.iter().enumerate() {
        if label == NO_REGION {
            continue;
        }

        let (x, y) = (index % width, index / width);
        let slot = &mut boxes[label as usize];

        *slot = Some(match *slot {
            None => (x, y, x, y),
            Some((x0, y0, x1, y1)) => (x0.min(x), y0.min(y), x1.max(x), y1.max(y)),
        });
    }

    boxes
}

fn heat(source: &RgbaImage, rendered: &RgbaImage) -> Result<Vec<u8>, VectorizeError> {
    let map = RgbaImage::from_fn(source.width(), source.height(), |x, y| {
        let expected = blend(*source.get_pixel(x, y));
        let actual = blend(*rendered.get_pixel(x, y));
        let difference = (delta_e(lab(color(expected)), lab(color(actual))) / HEAT_FULL).min(1.0);
        let gray = ((u32::from(expected[0]) + u32::from(expected[1]) + u32::from(expected[2])) / 3)
            as f32
            * 0.5
            + 100.0;
        let mix = |target: f32| (gray * (1.0 - difference) + target * difference) as u8;

        Rgba([mix(255.0), mix(0.0), mix(0.0), 255])
    });

    let longest = map.width().max(map.height());

    if longest <= PREVIEW_MAX_SIDE {
        return encode_png(&map);
    }

    let factor = f64::from(PREVIEW_MAX_SIDE) / f64::from(longest);

    encode_png(&image::imageops::resize(
        &map,
        (f64::from(map.width()) * factor) as u32,
        (f64::from(map.height()) * factor) as u32,
        FilterType::Triangle,
    ))
}

fn parse_hex(hex: &str) -> [u8; 3] {
    let value = u32::from_str_radix(hex.trim_start_matches('#'), 16).unwrap_or(0);

    [(value >> 16) as u8, (value >> 8) as u8, value as u8]
}

fn color([r, g, b]: [u8; 3]) -> Color {
    Color::new(r, g, b)
}

fn round3(value: f64) -> f64 {
    (value * 1000.0).round() / 1000.0
}
