use std::io::Cursor;

use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine as _;
use image::codecs::png::PngEncoder;
use image::{ImageEncoder, RgbaImage};
use resvg::tiny_skia::{Pixmap, Transform};

use super::error::VectorizeError;

pub fn encode_png(image: &RgbaImage) -> Result<Vec<u8>, VectorizeError> {
    let mut bytes = Vec::new();

    PngEncoder::new(Cursor::new(&mut bytes))
        .write_image(
            image.as_raw(),
            image.width(),
            image.height(),
            image::ExtendedColorType::Rgba8,
        )
        .map_err(|error| VectorizeError::Failed(format!("PNG encoding failed: {error}")))?;

    Ok(bytes)
}

pub fn data_uri(png: &[u8]) -> String {
    format!("data:image/png;base64,{}", BASE64_STANDARD.encode(png))
}

pub fn render_svg(
    svg: &str,
    view_width: f64,
    width: u32,
    height: u32,
) -> Result<Vec<u8>, VectorizeError> {
    let tree = usvg::Tree::from_str(svg, &usvg::Options::default()).map_err(|error| {
        VectorizeError::Failed(format!("the overlay could not be built: {error}"))
    })?;
    let mut pixmap =
        Pixmap::new(width, height).ok_or_else(|| VectorizeError::Failed("empty overlay".into()))?;
    let scale = (f64::from(width) / view_width) as f32;

    resvg::render(
        &tree,
        Transform::from_scale(scale, scale),
        &mut pixmap.as_mut(),
    );

    pixmap
        .encode_png()
        .map_err(|error| VectorizeError::Failed(format!("PNG encoding failed: {error}")))
}
