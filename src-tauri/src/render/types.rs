use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
use serde::{Deserialize, Serialize};

use super::{MAX_RENDER_DIMENSION, MAX_RENDER_MEMORY_BYTES, MAX_RENDER_PIXELS};

#[derive(Debug, Clone, Copy, Default, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum RenderPurpose {
    Thumbnail,
    #[default]
    Export,
    Ai,
    Test,
}

#[derive(Debug, Clone, Deserialize, Default)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum RenderBackground {
    #[default]
    Transparent,
    Solid {
        color: String,
    },
}

#[derive(Debug, Clone, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderFontConfig {
    #[serde(default)]
    pub load_system_fonts: bool,
    #[serde(default, deserialize_with = "deserialize_base64_fonts")]
    pub bundled_fonts: Vec<Vec<u8>>,
}

#[derive(Debug, Clone, Copy, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderBounds {
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderRequest {
    #[serde(default)]
    pub sanitized: bool,
    pub svg: String,
    #[serde(default)]
    pub revision: u64,
    #[serde(default)]
    pub width: Option<u32>,
    #[serde(default)]
    pub height: Option<u32>,
    #[serde(default)]
    pub scale: Option<f64>,
    #[serde(default)]
    pub bounds: Option<RenderBounds>,
    #[serde(default)]
    pub background: RenderBackground,
    #[serde(default)]
    pub fonts: RenderFontConfig,
    #[serde(default)]
    pub purpose: RenderPurpose,
    #[serde(default)]
    pub job_id: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum RenderWarningCode {
    FontMissing,
    FontSubstituted,
    ResourceMissing,
    BoundsApproximate,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderWarning {
    pub code: RenderWarningCode,
    pub message: String,
}

impl RenderWarning {
    pub(super) fn new(code: RenderWarningCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "snake_case")]
pub enum RenderErrorCode {
    InputNotSanitized,
    InputTooLarge,
    InvalidInput,
    InvalidRequest,
    InvalidBounds,
    UnsafeDimensions,
    ParseIncompatible,
    InvalidBackground,
    RasterAllocationFailed,
    PngEncodingFailed,
    Cancelled,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderError {
    pub code: RenderErrorCode,
    pub message: String,
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub warnings: Vec<RenderWarning>,
}

impl RenderError {
    pub(super) fn new(code: RenderErrorCode, message: impl Into<String>) -> Self {
        Self {
            code,
            message: message.into(),
            warnings: Vec::new(),
        }
    }

    pub(super) fn with_warnings(
        code: RenderErrorCode,
        message: impl Into<String>,
        warnings: Vec<RenderWarning>,
    ) -> Self {
        Self {
            code,
            message: message.into(),
            warnings,
        }
    }
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct RenderResult {
    pub bytes: Vec<u8>,
    pub width: u32,
    pub height: u32,
    pub revision: u64,
    pub engine_compatibility_key: String,
    pub warnings: Vec<RenderWarning>,
}

#[derive(Debug, Clone, Copy)]
pub(super) struct Limits {
    pub(super) max_dimension: u32,
    pub(super) max_pixels: u64,
    pub(super) max_memory_bytes: u64,
}

pub(super) fn limits_for(purpose: RenderPurpose) -> Limits {
    match purpose {
        RenderPurpose::Thumbnail => Limits {
            max_dimension: 4_096,
            max_pixels: 16 * 1024 * 1024,
            max_memory_bytes: 64 * 1024 * 1024,
        },
        RenderPurpose::Ai => Limits {
            max_dimension: 8_192,
            max_pixels: 32 * 1024 * 1024,
            max_memory_bytes: 128 * 1024 * 1024,
        },
        RenderPurpose::Export | RenderPurpose::Test => Limits {
            max_dimension: MAX_RENDER_DIMENSION,
            max_pixels: MAX_RENDER_PIXELS,
            max_memory_bytes: MAX_RENDER_MEMORY_BYTES,
        },
    }
}

fn deserialize_base64_fonts<'de, D>(deserializer: D) -> Result<Vec<Vec<u8>>, D::Error>
where
    D: serde::Deserializer<'de>,
{
    let encoded = Vec::<String>::deserialize(deserializer)?;

    encoded
        .iter()
        .map(|font| {
            BASE64_STANDARD
                .decode(font)
                .map_err(serde::de::Error::custom)
        })
        .collect()
}
