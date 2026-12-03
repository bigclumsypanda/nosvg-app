use std::io::Cursor;

use image::imageops::FilterType;
use image::{ImageReader, Limits, RgbaImage};

use super::error::VectorizeError;
use super::limits::{ANALYSIS_MAX_SIDE, MAX_SOURCE_PIXELS, OPAQUE_ALPHA};

#[derive(Debug, Clone)]
pub struct SourceImage {
    pub rgba: RgbaImage,
    pub source_width: u32,
    pub source_height: u32,
    pub scale: f64,
}

impl SourceImage {
    pub fn decode(bytes: &[u8]) -> Result<Self, VectorizeError> {
        let (width, height) = reader(bytes)?.into_dimensions().map_err(|error| {
            VectorizeError::Input(format!("not a picture NoSVG can read: {error}"))
        })?;

        if width == 0 || height == 0 || u64::from(width) * u64::from(height) > MAX_SOURCE_PIXELS {
            return Err(VectorizeError::Input(format!(
                "the picture is {width}×{height}; vectorizing takes at most {} megapixels",
                MAX_SOURCE_PIXELS / 1_000_000
            )));
        }

        let mut decoder = reader(bytes)?;
        let mut limits = Limits::default();
        limits.max_image_width = Some(width);
        limits.max_image_height = Some(height);
        decoder.limits(limits);

        let rgba = decoder
            .decode()
            .map_err(|error| {
                VectorizeError::Input(format!("the picture could not be decoded: {error}"))
            })?
            .into_rgba8();

        Ok(Self::from_rgba(rgba))
    }

    pub fn from_rgba(rgba: RgbaImage) -> Self {
        let (source_width, source_height) = rgba.dimensions();
        let longest = source_width.max(source_height);

        if longest <= ANALYSIS_MAX_SIDE {
            return Self {
                rgba,
                source_width,
                source_height,
                scale: 1.0,
            };
        }

        let scale = f64::from(longest) / f64::from(ANALYSIS_MAX_SIDE);
        let width = ((f64::from(source_width) / scale).round() as u32).max(1);
        let height = ((f64::from(source_height) / scale).round() as u32).max(1);

        Self {
            rgba: image::imageops::resize(&rgba, width, height, FilterType::Triangle),
            source_width,
            source_height,
            scale,
        }
    }

    pub fn width(&self) -> u32 {
        self.rgba.width()
    }

    pub fn height(&self) -> u32 {
        self.rgba.height()
    }

    pub fn is_opaque(&self, index: usize) -> bool {
        self.rgba.as_raw()[index * 4 + 3] >= OPAQUE_ALPHA
    }
}

fn reader(bytes: &[u8]) -> Result<ImageReader<Cursor<&[u8]>>, VectorizeError> {
    ImageReader::new(Cursor::new(bytes))
        .with_guessed_format()
        .map_err(|error| VectorizeError::Input(format!("not a picture NoSVG can read: {error}")))
}
