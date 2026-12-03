use std::sync::Arc;

use super::fonts::fonts_for;
use super::geometry::{finite_f32, map_bounds, parse_color, target_dimensions, FloatRect};
use super::metadata::{font_warnings, inspect_svg};
use super::types::{
    RenderBackground, RenderError, RenderErrorCode, RenderRequest, RenderResult, RenderWarning,
    RenderWarningCode,
};
use super::validation::{validate_font_payload, validate_raster_size, validate_request_shape};
use super::RENDER_ENGINE_COMPATIBILITY_KEY;

pub fn render_svg(request: &RenderRequest) -> Result<RenderResult, RenderError> {
    validate_request_shape(request)?;
    let metadata = inspect_svg(request)?;
    validate_font_payload(&request.fonts)?;

    let mut options = usvg::Options {
        resources_dir: None,
        ..usvg::Options::default()
    };
    // The pinned renderer has no `no_net` feature: keep the data-URL decoder but hard-block every file/HTTP/other URL.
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
    if request.bounds.is_some() {
        warnings.push(RenderWarning::new(
            RenderWarningCode::BoundsApproximate,
            "selected bounds are supplied by the document geometry service and may exclude marker/filter extents",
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

    let crop = request
        .bounds
        .map(|bounds| map_bounds(bounds, metadata.mapping, natural_width, natural_height))
        .transpose()?;
    let source = crop.unwrap_or(FloatRect {
        left: 0.0,
        top: 0.0,
        width: natural_width,
        height: natural_height,
    });
    let (width, height) = target_dimensions(request, source.width, source.height)?;
    validate_raster_size(width, height, request.purpose)?;

    let scale_x = f64::from(width) / source.width;
    let scale_y = f64::from(height) / source.height;
    let transform = resvg::tiny_skia::Transform::from_row(
        finite_f32(scale_x, "horizontal render scale")?,
        0.0,
        0.0,
        finite_f32(scale_y, "vertical render scale")?,
        finite_f32(-source.left * scale_x, "horizontal render translation")?,
        finite_f32(-source.top * scale_y, "vertical render translation")?,
    );

    let pixmap = paint_pixmap(
        &tree,
        transform,
        width,
        height,
        &request.background,
        &warnings,
    )?;
    let bytes = pixmap.encode_png().map_err(|error| {
        RenderError::with_warnings(
            RenderErrorCode::PngEncodingFailed,
            format!("canonical raster could not be encoded as PNG: {error}"),
            warnings.clone(),
        )
    })?;

    Ok(RenderResult {
        bytes,
        width,
        height,
        revision: request.revision,
        engine_compatibility_key: RENDER_ENGINE_COMPATIBILITY_KEY.to_string(),
        warnings,
    })
}

pub(super) fn paint_pixmap(
    tree: &usvg::Tree,
    transform: resvg::tiny_skia::Transform,
    width: u32,
    height: u32,
    background: &RenderBackground,
    warnings: &[RenderWarning],
) -> Result<resvg::tiny_skia::Pixmap, RenderError> {
    let mut pixmap = resvg::tiny_skia::Pixmap::new(width, height).ok_or_else(|| {
        RenderError::with_warnings(
            RenderErrorCode::RasterAllocationFailed,
            "raster allocation failed after the pre-allocation safety checks",
            warnings.to_vec(),
        )
    })?;
    if let RenderBackground::Solid { color } = background {
        let parsed = parse_color(color).ok_or_else(|| {
            RenderError::with_warnings(
                RenderErrorCode::InvalidBackground,
                format!(
                    "background color '{color}' is not a supported #RGB/#RGBA/#RRGGBB/#RRGGBBAA value"
                ),
                warnings.to_vec(),
            )
        })?;
        pixmap.fill(parsed);
    }
    resvg::render(tree, transform, &mut pixmap.as_mut());
    Ok(pixmap)
}
