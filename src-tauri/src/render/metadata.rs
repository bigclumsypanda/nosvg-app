use std::collections::HashSet;

use super::geometry::{parse_preserve_aspect_ratio, parse_view_box, RootMapping};
use super::types::{RenderError, RenderErrorCode, RenderRequest, RenderWarning, RenderWarningCode};

#[derive(Debug, Clone)]
pub(super) struct SvgMetadata {
    pub(super) mapping: RootMapping,
    pub(super) has_text: bool,
    pub(super) font_families: Vec<String>,
    pub(super) external_references: Vec<String>,
}

pub(super) fn inspect_svg(request: &RenderRequest) -> Result<SvgMetadata, RenderError> {
    if request.svg.to_ascii_lowercase().contains("<!doctype") {
        return Err(RenderError::new(
            RenderErrorCode::InvalidInput,
            "DOCTYPE/entity declarations are not accepted by the native renderer",
        ));
    }
    let document = roxmltree::Document::parse(&request.svg).map_err(|error| {
        RenderError::new(
            RenderErrorCode::InvalidInput,
            format!("sanitized SVG is not well-formed XML: {error}"),
        )
    })?;
    let root = document.root_element();
    let view_box = root.attribute("viewBox").and_then(parse_view_box);

    let mut has_text = false;
    let mut font_families = Vec::new();
    let mut external_references = Vec::new();
    for node in document.descendants().filter(|node| node.is_element()) {
        if node.tag_name().name().eq_ignore_ascii_case("text")
            || node.tag_name().name().eq_ignore_ascii_case("tspan")
        {
            has_text = true;
        }
        for attribute in node.attributes() {
            let name = attribute.name();
            let value = attribute.value();
            if name.eq_ignore_ascii_case("font-family") {
                font_families.extend(split_font_families(value));
            }
            if (name.eq_ignore_ascii_case("href") || name.eq_ignore_ascii_case("xlink:href"))
                && is_external_reference(value)
            {
                external_references.push(value.to_string());
            }
            let lower_value = value.to_ascii_lowercase();
            if lower_value.contains("url(") && !lower_value.contains("url(#") {
                external_references.push(value.to_string());
            }
            if name.eq_ignore_ascii_case("style") {
                for declaration in value.split(';') {
                    let Some((property, property_value)) = declaration.split_once(':') else {
                        continue;
                    };
                    if property.trim().eq_ignore_ascii_case("font-family") {
                        font_families.extend(split_font_families(property_value));
                    }
                }
            }
        }
    }
    font_families.sort_unstable();
    font_families.dedup();
    external_references.sort_unstable();
    external_references.dedup();

    Ok(SvgMetadata {
        mapping: RootMapping {
            view_box,
            preserve_aspect_ratio: parse_preserve_aspect_ratio(
                root.attribute("preserveAspectRatio"),
            ),
        },
        has_text,
        font_families,
        external_references,
    })
}

fn is_external_reference(value: &str) -> bool {
    let value = value.trim().to_ascii_lowercase();
    !(value.starts_with('#') || value.starts_with("data:"))
}

fn split_font_families(value: &str) -> Vec<String> {
    value
        .split(',')
        .map(|family| family.trim().trim_matches(['\'', '"']).to_string())
        .filter(|family| !family.is_empty())
        .collect()
}

pub(super) fn available_font_families(database: &usvg::fontdb::Database) -> HashSet<String> {
    database
        .faces()
        .flat_map(|face| {
            face.families
                .iter()
                .map(|(family, _)| family.to_ascii_lowercase())
        })
        .collect()
}

pub(super) fn font_warnings(
    metadata: &SvgMetadata,
    available: &HashSet<String>,
) -> Vec<RenderWarning> {
    if !metadata.has_text {
        return Vec::new();
    }
    if available.is_empty() {
        return vec![RenderWarning::new(
            RenderWarningCode::FontMissing,
            "text is present but no configured font source contains a usable font; native output may omit or substitute glyphs",
        )];
    }
    let requested = if metadata.font_families.is_empty() {
        vec!["Times New Roman".to_string()]
    } else {
        metadata.font_families.clone()
    };
    let generic = [
        "serif",
        "sans-serif",
        "monospace",
        "cursive",
        "fantasy",
        "system-ui",
    ];
    let missing: Vec<String> = requested
        .into_iter()
        .filter(|family| {
            !generic
                .iter()
                .any(|candidate| candidate.eq_ignore_ascii_case(family))
        })
        .filter(|family| !available.contains(&family.to_ascii_lowercase()))
        .collect();
    if missing.is_empty() {
        Vec::new()
    } else {
        vec![RenderWarning::new(
            RenderWarningCode::FontSubstituted,
            format!(
                "requested font family/families ({}) are not available in the configured font sources",
                missing.join(", ")
            ),
        )]
    }
}
