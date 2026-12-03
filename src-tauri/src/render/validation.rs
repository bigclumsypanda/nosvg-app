use super::types::{
    limits_for, RenderError, RenderErrorCode, RenderFontConfig, RenderPurpose, RenderRequest,
};
use super::{MAX_BUNDLED_FONT_BYTES, MAX_RENDER_INPUT_BYTES, MAX_SINGLE_BUNDLED_FONT_BYTES};

pub(super) fn validate_request_shape(request: &RenderRequest) -> Result<(), RenderError> {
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
    if request.width.is_some() && request.width == Some(0)
        || request.height.is_some() && request.height == Some(0)
    {
        return Err(RenderError::new(
            RenderErrorCode::InvalidRequest,
            "render width and height must be positive when supplied",
        ));
    }
    if let Some(scale) = request.scale {
        if !scale.is_finite() || scale <= 0.0 {
            return Err(RenderError::new(
                RenderErrorCode::InvalidRequest,
                "render scale must be finite and greater than zero",
            ));
        }
        if request.width.is_some() || request.height.is_some() {
            return Err(RenderError::new(
                RenderErrorCode::InvalidRequest,
                "render scale cannot be combined with an explicit width or height",
            ));
        }
    }
    if let Some(bounds) = request.bounds {
        if !bounds.x.is_finite()
            || !bounds.y.is_finite()
            || !bounds.width.is_finite()
            || !bounds.height.is_finite()
            || bounds.width <= 0.0
            || bounds.height <= 0.0
            || bounds.x.abs() > 1.0e9
            || bounds.y.abs() > 1.0e9
            || bounds.width > 1.0e9
            || bounds.height > 1.0e9
        {
            return Err(RenderError::new(
                RenderErrorCode::InvalidBounds,
                "render bounds must be finite, positive and within the supported coordinate range",
            ));
        }
    }
    Ok(())
}

pub(super) fn validate_font_payload(fonts: &RenderFontConfig) -> Result<(), RenderError> {
    let mut total = 0usize;
    for font in &fonts.bundled_fonts {
        if font.len() > MAX_SINGLE_BUNDLED_FONT_BYTES {
            return Err(RenderError::new(
                RenderErrorCode::InvalidRequest,
                format!("one bundled font exceeds the {MAX_SINGLE_BUNDLED_FONT_BYTES}-byte limit"),
            ));
        }
        total = total.checked_add(font.len()).ok_or_else(|| {
            RenderError::new(
                RenderErrorCode::InvalidRequest,
                "bundled font byte count overflowed",
            )
        })?;
    }
    if total > MAX_BUNDLED_FONT_BYTES {
        return Err(RenderError::new(
            RenderErrorCode::InvalidRequest,
            format!("bundled fonts exceed the {MAX_BUNDLED_FONT_BYTES}-byte limit"),
        ));
    }
    Ok(())
}

pub(super) fn validate_raster_size(
    width: u32,
    height: u32,
    purpose: RenderPurpose,
) -> Result<(), RenderError> {
    let limits = limits_for(purpose);
    if width == 0 || height == 0 || width > limits.max_dimension || height > limits.max_dimension {
        return Err(RenderError::new(
            RenderErrorCode::UnsafeDimensions,
            format!(
                "requested raster dimensions {width}x{height} exceed the {}px dimension limit for {purpose:?}",
                limits.max_dimension
            ),
        ));
    }
    let pixels = u64::from(width)
        .checked_mul(u64::from(height))
        .ok_or_else(|| {
            RenderError::new(
                RenderErrorCode::UnsafeDimensions,
                "requested raster pixel count overflowed",
            )
        })?;
    if pixels > limits.max_pixels {
        return Err(RenderError::new(
            RenderErrorCode::UnsafeDimensions,
            format!(
                "requested raster has {pixels} pixels, above the {}-pixel limit for {purpose:?}",
                limits.max_pixels
            ),
        ));
    }
    let estimated = pixels
        .checked_mul(8)
        .and_then(|bytes| bytes.checked_add(1024 * 1024))
        .ok_or_else(|| {
            RenderError::new(
                RenderErrorCode::UnsafeDimensions,
                "requested raster memory estimate overflowed",
            )
        })?;
    if estimated > limits.max_memory_bytes {
        return Err(RenderError::new(
            RenderErrorCode::UnsafeDimensions,
            format!(
                "requested raster estimates {estimated} bytes, above the {}-byte memory limit for {purpose:?}",
                limits.max_memory_bytes
            ),
        ));
    }
    Ok(())
}
