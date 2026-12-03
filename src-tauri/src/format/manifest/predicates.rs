use crate::format::error::SchemaIssue;

use super::{Binding, BindingKind, ParameterConstraints, ParameterKind};

const MAX_ID_LENGTH: usize = 64;

pub(super) fn is_identifier(value: &str) -> bool {
    if value.is_empty() || value.len() > MAX_ID_LENGTH {
        return false;
    }
    let mut chars = value.chars();
    match chars.next() {
        Some(first) if first.is_ascii_alphanumeric() => {}
        _ => return false,
    }
    chars.all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '_' || c == '-')
}

pub(super) fn is_rfc3339(value: &str) -> bool {
    let bytes = value.as_bytes();
    let len = bytes.len();
    if len < 20 {
        return false;
    }
    let digits = |range: std::ops::Range<usize>| {
        bytes
            .get(range.clone())
            .is_some_and(|slice| slice.iter().all(|b| b.is_ascii_digit()))
    };
    if !digits(0..4)
        || bytes.get(4) != Some(&b'-')
        || !digits(5..7)
        || bytes.get(7) != Some(&b'-')
        || !digits(8..10)
        || bytes.get(10) != Some(&b'T')
        || !digits(11..13)
        || bytes.get(13) != Some(&b':')
        || !digits(14..16)
        || bytes.get(16) != Some(&b':')
        || !digits(17..19)
    {
        return false;
    }
    let month: u8 = bytes[5..7].iter().fold(0, |acc, b| acc * 10 + (b - b'0'));
    let day: u8 = bytes[8..10].iter().fold(0, |acc, b| acc * 10 + (b - b'0'));
    let hour: u8 = bytes[11..13].iter().fold(0, |acc, b| acc * 10 + (b - b'0'));
    let minute: u8 = bytes[14..16].iter().fold(0, |acc, b| acc * 10 + (b - b'0'));
    let second: u8 = bytes[17..19].iter().fold(0, |acc, b| acc * 10 + (b - b'0'));
    if !(1..=12).contains(&month) || !(1..=31).contains(&day) {
        return false;
    }
    if hour > 23 || minute > 59 || second > 60 {
        return false;
    }

    let mut offset = 19;
    if let Some(fraction) = bytes.get(offset) {
        if *fraction == b'.' {
            offset += 1;
            let start = offset;
            while bytes.get(offset).is_some_and(|b| b.is_ascii_digit()) {
                offset += 1;
            }
            if offset == start {
                return false;
            }
        }
    }
    match bytes.get(offset) {
        Some(b'Z') => offset == len - 1,
        Some(b'+' | b'-') => {
            let tail = &bytes[offset + 1..];
            if tail.len() != 5
                || !tail[..2].iter().all(|b| b.is_ascii_digit())
                || tail[2] != b':'
                || !tail[3..].iter().all(|b| b.is_ascii_digit())
            {
                return false;
            }
            let zone_hour: u8 = tail[..2].iter().fold(0, |acc, b| acc * 10 + (b - b'0'));
            let zone_minute: u8 = tail[3..].iter().fold(0, |acc, b| acc * 10 + (b - b'0'));
            zone_hour <= 23 && zone_minute <= 59
        }
        _ => false,
    }
}

pub(super) fn is_lowercase_uuid(value: &str) -> bool {
    let bytes = value.as_bytes();
    if bytes.len() != 36 {
        return false;
    }
    for (index, byte) in bytes.iter().enumerate() {
        match index {
            8 | 13 | 18 | 23 => {
                if *byte != b'-' {
                    return false;
                }
            }
            _ => {
                if !byte.is_ascii_hexdigit() || byte.is_ascii_uppercase() {
                    return false;
                }
            }
        }
    }
    true
}

pub(super) fn validate_length(
    issues: &mut Vec<SchemaIssue>,
    location: &str,
    value: &str,
    min: usize,
    max: usize,
) {
    let length = value.chars().count();
    if length < min || length > max {
        issues.push(SchemaIssue {
            location: location.into(),
            message: format!("must be {min}..={max} characters, got {length}"),
        });
    }
}

pub(super) fn validate_timestamp(issues: &mut Vec<SchemaIssue>, location: &str, value: &str) {
    if !is_rfc3339(value) {
        issues.push(SchemaIssue {
            location: location.into(),
            message: "must be an RFC 3339 timestamp (YYYY-MM-DDTHH:MM:SS...)".into(),
        });
    }
}

pub(super) fn is_preserve_aspect_ratio(value: &str) -> bool {
    let meet_or_slice = |s: &str| s == "meet" || s == "slice";
    value == "none"
        || matches!(
            value,
            "xMinYMin"
                | "xMidYMin"
                | "xMaxYMin"
                | "xMinYMid"
                | "xMidYMid"
                | "xMaxYMid"
                | "xMinYMax"
                | "xMidYMax"
                | "xMaxYMax"
        )
        || value.strip_prefix("xMinYMin ").is_some_and(meet_or_slice)
        || value.strip_prefix("xMidYMin ").is_some_and(meet_or_slice)
        || value.strip_prefix("xMaxYMin ").is_some_and(meet_or_slice)
        || value.strip_prefix("xMinYMid ").is_some_and(meet_or_slice)
        || value.strip_prefix("xMidYMid ").is_some_and(meet_or_slice)
        || value.strip_prefix("xMaxYMid ").is_some_and(meet_or_slice)
        || value.strip_prefix("xMinYMax ").is_some_and(meet_or_slice)
        || value.strip_prefix("xMidYMax ").is_some_and(meet_or_slice)
        || value.strip_prefix("xMaxYMax ").is_some_and(meet_or_slice)
}

pub(super) fn is_lowercase_hex_sha256(value: &str) -> bool {
    value.len() == 64
        && value
            .bytes()
            .all(|b| b.is_ascii_digit() || (b'a'..=b'f').contains(&b))
}

pub(super) fn is_feature_flag_name(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= MAX_ID_LENGTH
        && value.starts_with(|c: char| c.is_ascii_lowercase())
        && value.chars().all(|c| {
            c.is_ascii_lowercase() || c.is_ascii_digit() || c == '.' || c == '_' || c == '-'
        })
}

pub(super) fn is_capability_id(value: &str) -> bool {
    !value.is_empty()
        && value.len() <= MAX_ID_LENGTH
        && value.split('.').all(|part| {
            !part.is_empty()
                && part.starts_with(|c: char| c.is_ascii_lowercase())
                && part
                    .chars()
                    .all(|c| c.is_ascii_lowercase() || c.is_ascii_digit())
        })
}

pub(super) fn is_hex_color(value: &str) -> bool {
    let hex = value.strip_prefix('#');
    matches!(hex, Some(hex) if (hex.len() == 6 || hex.len() == 8)
        && hex.bytes().all(|b| b.is_ascii_hexdigit()))
}

const MAX_TEXT_VALUE_LENGTH: usize = 4096;

// Enum options are user-influenced: never allow markup, style terminators or active-URL payloads (mirrors TS isSafeToken).
pub(super) fn is_safe_token(value: &str) -> bool {
    if value.is_empty() || value.len() > 128 {
        return false;
    }
    if value.contains(['<', '>', '"', '\'', '`', ';', '{', '}']) {
        return false;
    }
    let lower = value.to_ascii_lowercase();
    !(lower.contains("url(") || lower.contains("javascript:"))
}

// Mirrors the TS allowlists; the native validator must stay authoritative when the frontend is bypassed. Update both.
pub(super) fn is_parameter_attribute(value: &str) -> bool {
    is_parameter_style_property(value)
        || matches!(value, "offset" | "stdDeviation" | "dx" | "dy")
        || is_numeric_attribute(value)
}

pub(super) fn is_parameter_style_property(value: &str) -> bool {
    is_color_property(value) || is_opacity_property(value) || is_enum_property(value)
}

fn is_color_property(value: &str) -> bool {
    matches!(
        value,
        "fill" | "stroke" | "color" | "stop-color" | "flood-color"
    )
}

fn is_opacity_property(value: &str) -> bool {
    matches!(
        value,
        "opacity" | "fill-opacity" | "stroke-opacity" | "stop-opacity" | "flood-opacity"
    )
}

fn is_enum_property(value: &str) -> bool {
    matches!(
        value,
        "display"
            | "visibility"
            | "stroke-linecap"
            | "stroke-linejoin"
            | "stroke-dasharray"
            | "font-weight"
            | "font-style"
            | "font-family"
            | "text-anchor"
    )
}

fn is_numeric_attribute(value: &str) -> bool {
    matches!(
        value,
        "x" | "y"
            | "width"
            | "height"
            | "cx"
            | "cy"
            | "r"
            | "rx"
            | "ry"
            | "x1"
            | "y1"
            | "x2"
            | "y2"
            | "stroke-width"
            | "stroke-dashoffset"
            | "font-size"
            | "letter-spacing"
            | "offset"
            | "stdDeviation"
            | "dx"
            | "dy"
    )
}

pub(super) fn is_transform_component(value: &str) -> bool {
    matches!(
        value,
        "translate-x" | "translate-y" | "scale-x" | "scale-y" | "rotate"
    )
}

pub(super) fn parameter_binding_compatibility_issue(
    kind: &ParameterKind,
    binding: &Binding,
) -> Option<String> {
    let property = binding.attribute.as_deref().or(binding.property.as_deref());
    let compatible = match kind {
        ParameterKind::Color => {
            property.is_some_and(is_color_property)
                && matches!(binding.kind, BindingKind::Attribute | BindingKind::Style)
        }
        ParameterKind::Opacity => {
            property.is_some_and(is_opacity_property)
                && matches!(binding.kind, BindingKind::Attribute | BindingKind::Style)
        }
        ParameterKind::Number => match binding.kind {
            BindingKind::Transform => true,
            BindingKind::Attribute => property.is_some_and(is_numeric_attribute),
            _ => false,
        },
        ParameterKind::Boolean => {
            matches!(property, Some("display" | "visibility"))
                && matches!(binding.kind, BindingKind::Attribute | BindingKind::Style)
        }
        ParameterKind::Enum => {
            property.is_some_and(is_enum_property)
                && matches!(binding.kind, BindingKind::Attribute | BindingKind::Style)
        }
        ParameterKind::Text => matches!(binding.kind, BindingKind::Text),
    };
    (!compatible).then(|| "binding target property is incompatible with parameter kind".into())
}

pub(super) fn is_media_type(value: &str) -> bool {
    let Some((top, sub)) = value.split_once('/') else {
        return false;
    };
    if sub.contains('/') {
        return false;
    }
    let token = |part: &str| {
        !part.is_empty()
            && part.len() <= 64
            && part.bytes().all(|b| {
                b.is_ascii_alphanumeric()
                    || matches!(
                        b,
                        b'!' | b'#' | b'$' | b'&' | b'^' | b'_' | b'.' | b'+' | b'-'
                    )
            })
    };
    token(top) && token(sub)
}

pub(super) fn parameter_default_matches_kind(
    kind: &ParameterKind,
    default: &serde_json::Value,
    constraints: Option<&ParameterConstraints>,
) -> bool {
    let numeric_value = match kind {
        ParameterKind::Number | ParameterKind::Opacity => default.as_f64(),
        _ => None,
    };
    let numeric_is_valid = |value: f64, opacity: bool| {
        if !value.is_finite() || (opacity && !(0.0..=1.0).contains(&value)) {
            return false;
        }
        let Some(constraints) = constraints else {
            return true;
        };
        if constraints.min.is_some_and(|min| value < min)
            || constraints.max.is_some_and(|max| value > max)
        {
            return false;
        }
        constraints.step.is_none_or(|step| {
            let origin = constraints.min.unwrap_or(0.0);
            let steps = (value - origin) / step;
            steps.is_finite() && (steps - steps.round()).abs() <= 1e-9
        })
    };
    match kind {
        ParameterKind::Color => default.as_str().is_some_and(is_hex_color),
        ParameterKind::Number => numeric_value.is_some_and(|value| numeric_is_valid(value, false)),
        ParameterKind::Opacity => numeric_value.is_some_and(|value| numeric_is_valid(value, true)),
        ParameterKind::Boolean => default.is_boolean(),
        ParameterKind::Enum => {
            let Some(value) = default.as_str() else {
                return false;
            };
            match constraints.and_then(|c| c.options.as_ref()) {
                Some(options) => options.iter().any(|option| option == value),
                None => false,
            }
        }
        ParameterKind::Text => default
            .as_str()
            .is_some_and(|text| text.len() <= MAX_TEXT_VALUE_LENGTH),
    }
}
