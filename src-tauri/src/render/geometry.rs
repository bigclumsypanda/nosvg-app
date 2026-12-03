use super::types::{RenderBounds, RenderError, RenderErrorCode, RenderRequest};

#[derive(Debug, Clone, Copy)]
pub(super) struct FloatRect {
    pub(super) left: f64,
    pub(super) top: f64,
    pub(super) width: f64,
    pub(super) height: f64,
}

#[derive(Debug, Clone, Copy)]
pub(super) struct RootMapping {
    pub(super) view_box: Option<(f64, f64, f64, f64)>,
    pub(super) preserve_aspect_ratio: PreserveAspectRatio,
}

#[derive(Debug, Clone, Copy)]
pub(super) enum PreserveAspectRatio {
    None,
    Meet(Align),
    Slice(Align),
}

#[derive(Debug, Clone, Copy)]
pub(super) struct Align {
    pub(super) x: AxisAlign,
    pub(super) y: AxisAlign,
}

#[derive(Debug, Clone, Copy)]
pub(super) enum AxisAlign {
    Min,
    Mid,
    Max,
}

pub(super) fn target_dimensions(
    request: &RenderRequest,
    source_width: f64,
    source_height: f64,
) -> Result<(u32, u32), RenderError> {
    let rounded = |value: f64, label: &str| {
        if !value.is_finite() || value < 1.0 || value > f64::from(u32::MAX) {
            return Err(RenderError::new(
                RenderErrorCode::UnsafeDimensions,
                format!("{label} produces an unsupported raster dimension"),
            ));
        }
        Ok(value.round() as u32)
    };

    match (request.width, request.height, request.scale) {
        (Some(width), Some(height), None) => Ok((width, height)),
        (Some(width), None, None) => Ok((
            width,
            rounded(
                f64::from(width) * source_height / source_width,
                "width-derived height",
            )?,
        )),
        (None, Some(height), None) => Ok((
            rounded(
                f64::from(height) * source_width / source_height,
                "height-derived width",
            )?,
            height,
        )),
        (None, None, Some(scale)) => Ok((
            rounded(source_width * scale, "scaled width")?,
            rounded(source_height * scale, "scaled height")?,
        )),
        (None, None, None) => Ok((
            rounded(source_width, "natural width")?,
            rounded(source_height, "natural height")?,
        )),
        _ => Err(RenderError::new(
            RenderErrorCode::InvalidRequest,
            "render size request contains conflicting dimensions",
        )),
    }
}

pub(super) fn map_bounds(
    bounds: RenderBounds,
    mapping: RootMapping,
    natural_width: f64,
    natural_height: f64,
) -> Result<FloatRect, RenderError> {
    let (left, top, width, height) =
        if let Some((min_x, min_y, view_width, view_height)) = mapping.view_box {
            let raw_scale_x = natural_width / view_width;
            let raw_scale_y = natural_height / view_height;
            let (scale_x, scale_y, offset_x, offset_y) = match mapping.preserve_aspect_ratio {
                PreserveAspectRatio::None => (raw_scale_x, raw_scale_y, 0.0, 0.0),
                PreserveAspectRatio::Meet(align) | PreserveAspectRatio::Slice(align) => {
                    let scale = match mapping.preserve_aspect_ratio {
                        PreserveAspectRatio::Meet(_) => raw_scale_x.min(raw_scale_y),
                        PreserveAspectRatio::Slice(_) => raw_scale_x.max(raw_scale_y),
                        PreserveAspectRatio::None => unreachable!(),
                    };
                    let extra_x = natural_width - view_width * scale;
                    let extra_y = natural_height - view_height * scale;
                    let offset = |value: f64, alignment: AxisAlign| match alignment {
                        AxisAlign::Min => 0.0,
                        AxisAlign::Mid => value / 2.0,
                        AxisAlign::Max => value,
                    };
                    let offset_x = offset(extra_x, align.x);
                    let offset_y = offset(extra_y, align.y);
                    (scale, scale, offset_x, offset_y)
                }
            };
            (
                (bounds.x - min_x) * scale_x + offset_x,
                (bounds.y - min_y) * scale_y + offset_y,
                bounds.width * scale_x.abs(),
                bounds.height * scale_y.abs(),
            )
        } else {
            (bounds.x, bounds.y, bounds.width, bounds.height)
        };
    if !left.is_finite()
        || !top.is_finite()
        || !width.is_finite()
        || !height.is_finite()
        || width <= 0.0
        || height <= 0.0
        || left.abs() > 1.0e12
        || top.abs() > 1.0e12
    {
        return Err(RenderError::new(
            RenderErrorCode::InvalidBounds,
            "render bounds cannot be mapped into the canonical viewport",
        ));
    }
    Ok(FloatRect {
        left,
        top,
        width,
        height,
    })
}

pub(super) fn parse_preserve_aspect_ratio(value: Option<&str>) -> PreserveAspectRatio {
    let tokens: Vec<&str> = value
        .unwrap_or("xMidYMid meet")
        .split_ascii_whitespace()
        .collect();
    if tokens.first().is_some_and(|token| *token == "none") {
        return PreserveAspectRatio::None;
    }
    let align = match tokens.first().copied().unwrap_or("xMidYMid") {
        "xMinYMin" => Align {
            x: AxisAlign::Min,
            y: AxisAlign::Min,
        },
        "xMinYMid" => Align {
            x: AxisAlign::Min,
            y: AxisAlign::Mid,
        },
        "xMinYMax" => Align {
            x: AxisAlign::Min,
            y: AxisAlign::Max,
        },
        "xMaxYMin" => Align {
            x: AxisAlign::Max,
            y: AxisAlign::Min,
        },
        "xMaxYMid" => Align {
            x: AxisAlign::Max,
            y: AxisAlign::Mid,
        },
        "xMaxYMax" => Align {
            x: AxisAlign::Max,
            y: AxisAlign::Max,
        },
        "xMidYMin" => Align {
            x: AxisAlign::Mid,
            y: AxisAlign::Min,
        },
        "xMidYMax" => Align {
            x: AxisAlign::Mid,
            y: AxisAlign::Max,
        },
        _ => Align {
            x: AxisAlign::Mid,
            y: AxisAlign::Mid,
        },
    };
    if tokens.get(1).is_some_and(|token| *token == "slice") {
        PreserveAspectRatio::Slice(align)
    } else {
        PreserveAspectRatio::Meet(align)
    }
}

pub(super) fn parse_view_box(value: &str) -> Option<(f64, f64, f64, f64)> {
    let numbers: Vec<f64> = value
        .split(|character: char| character.is_ascii_whitespace() || character == ',')
        .filter(|part| !part.is_empty())
        .filter_map(|part| part.parse().ok())
        .collect();
    if numbers.len() != 4
        || numbers[2] <= 0.0
        || numbers[3] <= 0.0
        || !numbers.iter().all(|value| value.is_finite())
    {
        return None;
    }
    Some((numbers[0], numbers[1], numbers[2], numbers[3]))
}

pub(super) fn finite_f32(value: f64, label: &str) -> Result<f32, RenderError> {
    if !value.is_finite() || value.abs() > f64::from(f32::MAX) {
        return Err(RenderError::new(
            RenderErrorCode::InvalidBounds,
            format!("{label} is outside the finite renderer range"),
        ));
    }
    Ok(value as f32)
}

pub(super) fn parse_color(value: &str) -> Option<resvg::tiny_skia::Color> {
    let hex = value.trim().strip_prefix('#')?;
    let expand = |digit: u8| digit | (digit << 4);
    let nibble = |digit: u8| match digit {
        b'0'..=b'9' => Some(digit - b'0'),
        b'a'..=b'f' => Some(digit - b'a' + 10),
        b'A'..=b'F' => Some(digit - b'A' + 10),
        _ => None,
    };
    let bytes = hex.as_bytes();
    let channel = |high: u8, low: u8| Some(nibble(high)? * 16 + nibble(low)?);
    let (red, green, blue, alpha) = match bytes.len() {
        3 => (
            expand(nibble(bytes[0])?),
            expand(nibble(bytes[1])?),
            expand(nibble(bytes[2])?),
            255,
        ),
        4 => (
            expand(nibble(bytes[0])?),
            expand(nibble(bytes[1])?),
            expand(nibble(bytes[2])?),
            expand(nibble(bytes[3])?),
        ),
        6 => (
            channel(bytes[0], bytes[1])?,
            channel(bytes[2], bytes[3])?,
            channel(bytes[4], bytes[5])?,
            255,
        ),
        8 => (
            channel(bytes[0], bytes[1])?,
            channel(bytes[2], bytes[3])?,
            channel(bytes[4], bytes[5])?,
            channel(bytes[6], bytes[7])?,
        ),
        _ => return None,
    };
    Some(resvg::tiny_skia::Color::from_rgba8(red, green, blue, alpha))
}
