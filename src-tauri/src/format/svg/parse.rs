use std::collections::HashSet;

use roxmltree::{Document, ParsingOptions};

use crate::format::error::OpenError;
use crate::format::manifest::ViewBox;
use crate::format::{MAX_XML_DEPTH, MAX_XML_NODES};

use super::canonical::canonical_xml;
use super::{Artwork, DATA_NOSVG_ID, SVG_NAMESPACE};

pub fn parse_artwork(xml: &str) -> Result<Artwork, OpenError> {
    // Reject deep nesting iteratively before the recursive parser/serializer, which would overflow the stack on hostile input.
    check_nesting_depth(xml)?;
    let options = ParsingOptions {
        allow_dtd: false,
        nodes_limit: MAX_XML_NODES,
        entity_resolver: None,
    };
    let doc = Document::parse_with_options(xml, options).map_err(|error| {
        OpenError::svg_error(format!("artwork.svg is not well-formed XML: {error}"))
    })?;

    let root = doc.root_element();
    let root_name = root.tag_name();
    if root_name.name() != "svg" || root_name.namespace() != Some(SVG_NAMESPACE) {
        return Err(OpenError::svg_error(
            "artwork.svg root element must be <svg> in the SVG namespace",
        ));
    }

    check_active_content(&doc)?;

    let mut managed_ids = Vec::new();
    let mut seen: HashSet<String> = HashSet::new();
    for node in doc.descendants() {
        if !node.is_element() {
            continue;
        }
        let Some(id) = node.attribute(DATA_NOSVG_ID) else {
            continue;
        };
        if id.is_empty() || !is_managed_id(id) {
            return Err(OpenError::svg_error(format!(
                "data-nosvg-id '{id}' is invalid \
                 (expected [A-Za-z0-9][A-Za-z0-9._-]{{0,63}})"
            )));
        }
        if !seen.insert(id.to_string()) {
            return Err(OpenError::svg_error(format!(
                "duplicate data-nosvg-id '{id}' in artwork.svg"
            )));
        }
        managed_ids.push(id.to_string());
    }

    let root_view_box = match root.attribute("viewBox") {
        Some(value) => Some(parse_view_box(value)?),
        None => None,
    };

    Ok(Artwork {
        canonical: canonical_xml(&doc)?,
        managed_ids,
        root_view_box,
    })
}

// Authoritative native gate: a hand-crafted container must not bypass the sanitizer's active-content rules.
fn check_active_content(doc: &roxmltree::Document) -> Result<(), OpenError> {
    const FORBIDDEN_ELEMENTS: &[&str] = &[
        "script",
        "foreignobject",
        "style",
        "a",
        "animate",
        "animatetransform",
        "animatemotion",
        "set",
        "discard",
        "feimage",
    ];
    for node in doc.descendants() {
        if !node.is_element() {
            continue;
        }
        let name = node.tag_name().name();
        // Compare case-insensitively: the preview parses as HTML, where `<SCRIPT>`/`<FOREIGNOBJECT>` execute like lowercase.
        if FORBIDDEN_ELEMENTS.contains(&name.to_ascii_lowercase().as_str()) {
            return Err(OpenError::svg_error(format!(
                "artwork.svg contains forbidden active element <{name}>"
            )));
        }
        for attribute in node.attributes() {
            let attr_name = attribute.name();
            let attr_lower = attr_name.to_ascii_lowercase();
            if attr_lower.len() > 2 && attr_lower.starts_with("on") {
                return Err(OpenError::svg_error(format!(
                    "artwork.svg contains event-handler attribute '{attr_name}' on <{name}>"
                )));
            }
            let value = attribute.value();
            if value.to_ascii_lowercase().contains("javascript:") {
                return Err(OpenError::svg_error(format!(
                    "artwork.svg contains an active URL scheme on '{attr_name}'"
                )));
            }
            if matches!(attr_lower.as_str(), "href" | "xlink:href")
                && !value.starts_with('#')
                && !value.trim_start().starts_with("url(#")
                && !is_embedded_image(value)
            {
                return Err(OpenError::svg_error(format!(
                    "artwork.svg contains an external or non-embedded reference on '{attr_name}'"
                )));
            }
            // External URL schemes are never valid anywhere (e.g. `cursor="url(http://…)"` would phone home).
            {
                let lower_value = value.to_ascii_lowercase();
                if lower_value.contains("http://")
                    || lower_value.contains("https://")
                    || lower_value.contains("file://")
                    || lower_value.contains("ftp://")
                {
                    return Err(OpenError::svg_error(format!(
                        "artwork.svg contains an external URL on '{attr_name}'"
                    )));
                }
            }
            if attr_name == "style" {
                let lower = value.to_ascii_lowercase();
                if lower.contains("url(")
                    || lower.contains("expression(")
                    || lower.contains("@import")
                    || lower.contains("-moz-binding")
                {
                    return Err(OpenError::svg_error(
                        "artwork.svg contains unsafe CSS on a style attribute",
                    ));
                }
            }
        }
    }
    Ok(())
}

// Admit only `data:image/{png,jpeg,webp}` (mirrors the browser sanitizer); `data:image/svg+xml` can carry active content.
fn is_embedded_image(value: &str) -> bool {
    let lower = value.to_ascii_lowercase();
    (lower.starts_with("data:image/png;base64,")
        || lower.starts_with("data:image/jpeg;base64,")
        || lower.starts_with("data:image/webp;base64,"))
        && value[value.find(',').unwrap_or(0)..]
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || matches!(c, '+' | '/' | '=' | ','))
}

pub(super) fn parse_view_box(value: &str) -> Result<ViewBox, OpenError> {
    let numbers: Vec<f64> = value
        .split(|c: char| c.is_whitespace() || c == ',')
        .filter(|part| !part.is_empty())
        .map(|part| {
            part.parse::<f64>().map_err(|error| {
                OpenError::svg_error(format!("invalid viewBox '{value}': {error}"))
            })
        })
        .collect::<Result<_, _>>()?;
    if numbers.len() != 4 {
        return Err(OpenError::svg_error(format!(
            "invalid viewBox '{value}': expected 4 numbers, got {}",
            numbers.len()
        )));
    }
    let [min_x, min_y, width, height] = [numbers[0], numbers[1], numbers[2], numbers[3]];
    if !min_x.is_finite() || !min_y.is_finite() || !width.is_finite() || !height.is_finite() {
        return Err(OpenError::svg_error(format!(
            "invalid viewBox '{value}': values must be finite"
        )));
    }
    if width <= 0.0 || height <= 0.0 {
        return Err(OpenError::svg_error(format!(
            "invalid viewBox '{value}': width and height must be positive"
        )));
    }
    Ok(ViewBox {
        min_x,
        min_y,
        width,
        height,
    })
}

fn is_managed_id(value: &str) -> bool {
    if value.len() > 64 {
        return false;
    }
    let mut chars = value.chars();
    match chars.next() {
        Some(first) if first.is_ascii_alphanumeric() => {}
        _ => return false,
    }
    chars.all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '_' || c == '-')
}

fn check_nesting_depth(xml: &str) -> Result<(), OpenError> {
    let bytes = xml.as_bytes();
    let mut index = 0;
    let mut depth: usize = 0;
    while index < bytes.len() {
        if bytes[index] != b'<' {
            index += 1;
            continue;
        }
        if xml[index..].starts_with("<!--") {
            let Some(end) = xml[index + 4..].find("-->") else {
                return Ok(());
            };
            index += 4 + end + 3;
            continue;
        }
        if xml[index..].starts_with("<?") {
            let Some(end) = xml[index + 2..].find("?>") else {
                return Ok(());
            };
            index += 2 + end + 2;
            continue;
        }
        if xml[index..].starts_with("<![CDATA[") {
            let Some(end) = xml[index + 9..].find("]]>") else {
                return Ok(());
            };
            index += 9 + end + 3;
            continue;
        }
        if xml[index..].starts_with("<!") {
            let Some(end) = find_tag_end(bytes, index + 2) else {
                return Ok(());
            };
            index = end;
            continue;
        }
        if xml[index..].starts_with("</") {
            depth = depth.saturating_sub(1);
            let Some(end) = find_tag_end(bytes, index + 2) else {
                return Ok(());
            };
            index = end;
            continue;
        }
        let Some(end) = find_tag_end(bytes, index + 1) else {
            return Ok(());
        };
        let self_closing = end >= 2 && bytes[end - 2] == b'/';
        let nested = depth + 1;
        if nested > MAX_XML_DEPTH {
            return Err(OpenError::svg_error(format!(
                "artwork.svg nesting depth exceeds the {MAX_XML_DEPTH} level limit"
            )));
        }
        if !self_closing {
            depth = nested;
        }
        index = end;
    }
    Ok(())
}

fn find_tag_end(bytes: &[u8], start: usize) -> Option<usize> {
    let mut index = start;
    let mut quote: Option<u8> = None;
    while index < bytes.len() {
        let byte = bytes[index];
        if let Some(open) = quote {
            if byte == open {
                quote = None;
            }
        } else if byte == b'"' || byte == b'\'' {
            quote = Some(byte);
        } else if byte == b'>' {
            return Some(index + 1);
        }
        index += 1;
    }
    None
}
