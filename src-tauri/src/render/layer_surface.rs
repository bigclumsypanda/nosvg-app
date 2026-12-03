use std::sync::Arc;

use serde::{Deserialize, Serialize};

use super::fonts::fonts_for;
use super::metadata::{font_warnings, inspect_svg};
use super::raster::paint_pixmap;
use super::types::{
    RenderBackground, RenderError, RenderErrorCode, RenderFontConfig, RenderPurpose, RenderWarning,
    RenderWarningCode,
};
use super::validation::{validate_font_payload, validate_raster_size};
use super::MAX_RENDER_INPUT_BYTES;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize, Serialize)]
#[serde(rename_all = "lowercase")]
pub enum LayerSurfaceEncoding {
    Png,
    Rgba8,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LayerSurfaceRequest {
    #[serde(default)]
    pub sanitized: bool,
    pub svg: String,
    #[serde(default)]
    pub revision: u64,
    pub width: u32,
    pub height: u32,
    pub encoding: LayerSurfaceEncoding,
    #[serde(default)]
    pub fonts: RenderFontConfig,
    #[serde(default)]
    pub job_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum LayerSurfaceResult {
    Content {
        x: u32,
        y: u32,
        width: u32,
        height: u32,
        bytes: Vec<u8>,
        encoding: LayerSurfaceEncoding,
        revision: u64,
        warnings: Vec<RenderWarning>,
    },
    Empty {
        revision: u64,
        warnings: Vec<RenderWarning>,
    },
}

pub fn render_layer_surface(
    request: &LayerSurfaceRequest,
) -> Result<LayerSurfaceResult, RenderError> {
    if !request.sanitized {
        return Err(RenderError::new(
            RenderErrorCode::InputNotSanitized,
            "native rendering accepts only SVG that has passed the NoSVG sanitization pipeline",
        ));
    }

    if request.svg.len() > MAX_RENDER_INPUT_BYTES {
        return Err(RenderError::new(
            RenderErrorCode::InputTooLarge,
            format!("SVG input exceeds the {MAX_RENDER_INPUT_BYTES}-byte native render limit"),
        ));
    }

    validate_font_payload(&request.fonts)?;
    validate_raster_size(request.width, request.height, RenderPurpose::Export)?;

    let mut options = usvg::Options {
        resources_dir: None,
        ..usvg::Options::default()
    };
    let default_image_resolver = usvg::ImageHrefResolver::default();
    options.image_href_resolver = usvg::ImageHrefResolver {
        resolve_data: default_image_resolver.resolve_data,
        resolve_string: Box::new(|_href, _base| None),
    };

    let fonts = fonts_for(&request.fonts);
    options.fontdb = Arc::clone(&fonts.database);
    let mut warnings = Vec::new();

    if !request.fonts.bundled_fonts.is_empty() && fonts.bundled_faces == 0 {
        warnings.push(RenderWarning::new(
            RenderWarningCode::FontMissing,
            "none of the supplied bundled font files could be loaded",
        ));
    }

    let metadata = inspect_svg(&shared_shape_request(request))?;

    warnings.extend(font_warnings(&metadata, &fonts.families));

    if !metadata.external_references.is_empty() {
        warnings.push(RenderWarning::new(
            RenderWarningCode::ResourceMissing,
            format!(
                "{} external SVG resource reference(s) were not fetched; embed resources before rendering",
                metadata.external_references.len()
            ),
        ));
    }

    let tree = usvg::Tree::from_str(&request.svg, &options).map_err(|error| {
        RenderError::with_warnings(
            RenderErrorCode::ParseIncompatible,
            format!("canonical renderer could not parse the sanitized SVG: {error}"),
            warnings.clone(),
        )
    })?;
    let natural_width = f64::from(tree.size().width());
    let natural_height = f64::from(tree.size().height());

    if !natural_width.is_finite()
        || !natural_height.is_finite()
        || natural_width <= 0.0
        || natural_height <= 0.0
    {
        return Err(RenderError::with_warnings(
            RenderErrorCode::InvalidInput,
            "canonical renderer produced a non-positive SVG viewport",
            warnings,
        ));
    }

    let scale_x = f64::from(request.width) / natural_width;
    let scale_y = f64::from(request.height) / natural_height;
    let transform = resvg::tiny_skia::Transform::from_row(
        finite_f32(scale_x)?,
        0.0,
        0.0,
        finite_f32(scale_y)?,
        0.0,
        0.0,
    );
    let pixmap = paint_pixmap(
        &tree,
        transform,
        request.width,
        request.height,
        &RenderBackground::Transparent,
        &warnings,
    )?;
    let Some(rect) = tight_content_rect(&pixmap) else {
        return Ok(LayerSurfaceResult::Empty {
            revision: request.revision,
            warnings,
        });
    };

    match request.encoding {
        LayerSurfaceEncoding::Png => {
            let cropped = crop_pixmap(&pixmap, rect);
            let bytes = cropped.encode_png().map_err(|error| {
                RenderError::with_warnings(
                    RenderErrorCode::PngEncodingFailed,
                    format!("canonical raster could not be encoded as PNG: {error}"),
                    warnings.clone(),
                )
            })?;

            Ok(LayerSurfaceResult::Content {
                x: rect.0,
                y: rect.1,
                width: rect.2,
                height: rect.3,
                bytes,
                encoding: LayerSurfaceEncoding::Png,
                revision: request.revision,
                warnings,
            })
        }
        LayerSurfaceEncoding::Rgba8 => {
            let bytes = crop_straight_rgba8(&pixmap, rect);

            Ok(LayerSurfaceResult::Content {
                x: rect.0,
                y: rect.1,
                width: rect.2,
                height: rect.3,
                bytes,
                encoding: LayerSurfaceEncoding::Rgba8,
                revision: request.revision,
                warnings,
            })
        }
    }
}

fn shared_shape_request(request: &LayerSurfaceRequest) -> super::types::RenderRequest {
    super::types::RenderRequest {
        sanitized: request.sanitized,
        svg: request.svg.clone(),
        revision: request.revision,
        width: Some(request.width),
        height: Some(request.height),
        scale: None,
        bounds: None,
        background: RenderBackground::Transparent,
        fonts: request.fonts.clone(),
        purpose: RenderPurpose::Export,
        job_id: request.job_id.clone(),
    }
}

fn finite_f32(value: f64) -> Result<f32, RenderError> {
    if !value.is_finite() || value.abs() > f64::from(f32::MAX) {
        return Err(RenderError::new(
            RenderErrorCode::InvalidBounds,
            "layer surface render scale is outside the finite renderer range",
        ));
    }

    Ok(value as f32)
}

fn tight_content_rect(pixmap: &resvg::tiny_skia::Pixmap) -> Option<(u32, u32, u32, u32)> {
    let width = pixmap.width();
    let height = pixmap.height();
    let pixels = pixmap.pixels();
    let mut min_x = width;
    let mut min_y = height;
    let mut max_x = 0u32;
    let mut max_y = 0u32;
    let mut found = false;

    for y in 0..height {
        for x in 0..width {
            let index = (y * width + x) as usize;

            if pixels[index].alpha() == 0 {
                continue;
            }

            found = true;

            if x < min_x {
                min_x = x;
            }

            if y < min_y {
                min_y = y;
            }

            if x > max_x {
                max_x = x;
            }

            if y > max_y {
                max_y = y;
            }
        }
    }

    if !found {
        return None;
    }

    Some((min_x, min_y, max_x - min_x + 1, max_y - min_y + 1))
}

fn crop_pixmap(
    source: &resvg::tiny_skia::Pixmap,
    rect: (u32, u32, u32, u32),
) -> resvg::tiny_skia::Pixmap {
    let (x, y, width, height) = rect;
    let mut cropped = resvg::tiny_skia::Pixmap::new(width, height)
        .expect("cropped surface fits the validated canvas");
    let source_pixels = source.pixels();
    let source_width = source.width();

    for row in 0..height {
        for column in 0..width {
            let source_index = ((y + row) * source_width + (x + column)) as usize;
            let pixel = source_pixels[source_index];
            cropped.pixels_mut()[(row * width + column) as usize] = pixel;
        }
    }

    cropped
}

// Never premultiply: canvas premultiplication alters hidden RGB under partial alpha in PSD/Aseprite payloads.
fn crop_straight_rgba8(source: &resvg::tiny_skia::Pixmap, rect: (u32, u32, u32, u32)) -> Vec<u8> {
    let (x, y, width, height) = rect;
    let data = source.data();
    let source_width = source.width() as usize;
    let mut out = Vec::with_capacity(width as usize * height as usize * 4);

    for row in 0..height as usize {
        for column in 0..width as usize {
            let offset = ((y as usize + row) * source_width + (x as usize + column)) * 4;
            let red = data[offset];
            let green = data[offset + 1];
            let blue = data[offset + 2];
            let alpha = data[offset + 3];

            if alpha == 0 {
                out.extend_from_slice(&[0, 0, 0, 0]);
            } else if alpha == 255 {
                out.extend_from_slice(&[red, green, blue, 255]);
            } else {
                let unpremultiply = |channel: u8| {
                    ((u16::from(channel) * 255 + u16::from(alpha) / 2) / u16::from(alpha)).min(255)
                        as u8
                };
                out.extend_from_slice(&[
                    unpremultiply(red),
                    unpremultiply(green),
                    unpremultiply(blue),
                    alpha,
                ]);
            }
        }
    }

    out
}
