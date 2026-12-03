use std::fmt::Write;

use image::imageops::FilterType;
use vtracer::CancelToken;

use super::analysis::TraceEntry;
use super::error::VectorizeError;
use super::glyphs::{text_path, text_width};
use super::jobs::checkpoint;
use super::limits::PREVIEW_MAX_SIDE;
use super::paths::path_data;
use super::raster::{data_uri, encode_png, render_svg};

const LABEL_PX: f64 = 14.0;

const MIN_SIDE: u32 = 256;

const MIN_CROP: f64 = 24.0;

pub fn marks_png(
    entry: &TraceEntry,
    (crop, max_side): (Option<[f64; 4]>, Option<u32>),
    cancel: &CancelToken,
) -> Result<Vec<u8>, VectorizeError> {
    checkpoint(cancel)?;

    let scale = entry.image.scale;
    let (vx, vy, vw, vh) = view(entry, crop);
    let zoom = if crop.is_some() { 8.0 } else { 2.0 };
    let longest = vw.max(vh);
    let max_side = f64::from(
        max_side
            .unwrap_or(PREVIEW_MAX_SIDE)
            .clamp(MIN_SIDE, PREVIEW_MAX_SIDE),
    );
    let out_long = (longest * zoom).clamp(f64::from(MIN_SIDE), max_side);
    let unit = longest / out_long;
    let width = ((vw / unit).round() as u32).max(1);
    let height = ((vh / unit).round() as u32).max(1);

    let mut svg = format!(
        r#"<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vx:.2} {vy:.2} {vw:.2} {vh:.2}">"#
    );
    let _ = write!(
        svg,
        r##"<rect x="{vx:.2}" y="{vy:.2}" width="{vw:.2}" height="{vh:.2}" fill="#ffffff"/>"##
    );
    let _ = write!(
        svg,
        r#"<image href="{}" x="0" y="0" width="{}" height="{}" opacity="0.45" preserveAspectRatio="none"/>"#,
        background(entry, cancel)?,
        entry.image.width(),
        entry.image.height()
    );

    for (shape, region) in entry.doc.shapes.iter().zip(&entry.result.regions) {
        let data = path_data(&shape.path, 1.0);
        let _ = write!(
            svg,
            r##"<path d="{data}" fill="none" stroke="#ffffff" stroke-width="{:.3}" stroke-opacity="0.8"/>"##,
            unit * 2.5
        );
        let _ = write!(
            svg,
            r#"<path d="{data}" fill="none" stroke="{}" stroke-width="{:.3}"/>"#,
            outline(&region.color),
            unit
        );
    }

    for &[x1, y1, x2, y2] in &entry.result.closes {
        let _ = write!(
            svg,
            r##"<line x1="{:.2}" y1="{:.2}" x2="{:.2}" y2="{:.2}" stroke="#e5007a" stroke-width="{:.3}" stroke-dasharray="{:.3}"/>"##,
            x1 / scale,
            y1 / scale,
            x2 / scale,
            y2 / scale,
            unit * 3.0,
            unit * 6.0
        );
    }

    for &[x, y] in &entry.result.ends {
        let _ = write!(
            svg,
            r##"<circle cx="{:.2}" cy="{:.2}" r="{:.3}" fill="#e5007a" stroke="#ffffff" stroke-width="{:.3}"/>"##,
            x / scale,
            y / scale,
            unit * 4.0,
            unit * 1.5
        );
    }

    for region in entry.result.regions.iter().filter(|region| !region.small) {
        let [px, py] = region.label_point.map(|value| value / scale);

        if px < vx || py < vy || px > vx + vw || py > vy + vh {
            continue;
        }

        pill(
            &mut svg,
            &region.id,
            &region.color,
            (px, py),
            unit * LABEL_PX,
        );
    }

    svg.push_str("</svg>");
    checkpoint(cancel)?;

    let png = render_svg(&svg, vw, width, height)?;

    checkpoint(cancel)?;

    Ok(png)
}

fn view(entry: &TraceEntry, crop: Option<[f64; 4]>) -> (f64, f64, f64, f64) {
    let width = f64::from(entry.image.width());
    let height = f64::from(entry.image.height());

    let Some([x, y, w, h]) = crop else {
        return (0.0, 0.0, width, height);
    };

    let scale = entry.image.scale;
    let margin = (w.max(h) / scale * 0.15).max(4.0);
    let side_w = (w / scale + margin * 2.0).max(MIN_CROP);
    let side_h = (h / scale + margin * 2.0).max(MIN_CROP);
    let cx = (x + w / 2.0) / scale;
    let cy = (y + h / 2.0) / scale;
    let left = (cx - side_w / 2.0).clamp(0.0, (width - side_w).max(0.0));
    let top = (cy - side_h / 2.0).clamp(0.0, (height - side_h).max(0.0));

    (left, top, side_w.min(width), side_h.min(height))
}

fn background(entry: &TraceEntry, cancel: &CancelToken) -> Result<String, VectorizeError> {
    let image = &entry.image.rgba;
    let longest = image.width().max(image.height());
    let png = if longest > PREVIEW_MAX_SIDE {
        let factor = f64::from(PREVIEW_MAX_SIDE) / f64::from(longest);
        let resized = image::imageops::resize(
            image,
            (f64::from(image.width()) * factor) as u32,
            (f64::from(image.height()) * factor) as u32,
            FilterType::Triangle,
        );
        encode_png(&resized)?
    } else {
        encode_png(image)?
    };

    checkpoint(cancel)?;

    Ok(data_uri(&png))
}

fn pill(svg: &mut String, id: &str, color: &str, (cx, cy): (f64, f64), height: f64) {
    let text_w = text_width(id, height * 0.7);
    let pad = height * 0.3;
    let w = text_w + pad * 2.0;
    let x = cx - w / 2.0;
    let y = cy - height / 2.0;

    let _ = write!(
        svg,
        r##"<rect x="{x:.2}" y="{y:.2}" width="{w:.2}" height="{height:.2}" rx="{:.2}" fill="#ffffff" fill-opacity="0.92" stroke="{color}" stroke-width="{:.3}"/>"##,
        height / 2.0,
        height * 0.12
    );
    let _ = write!(
        svg,
        r##"<path d="{}" fill="none" stroke="#111111" stroke-width="{:.3}" stroke-linecap="round" stroke-linejoin="round"/>"##,
        text_path(id, x + pad, y + height * 0.15, height * 0.7),
        height * 0.11
    );
}

fn outline(color: &str) -> &str {
    let light = u32::from_str_radix(color.trim_start_matches('#'), 16).is_ok_and(|rgb| {
        let (r, g, b) = ((rgb >> 16) & 255, (rgb >> 8) & 255, rgb & 255);
        r * 299 + g * 587 + b * 114 > 200_000
    });

    if light {
        "#555555"
    } else {
        color
    }
}
