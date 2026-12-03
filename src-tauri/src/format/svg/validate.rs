use roxmltree::{Document, ParsingOptions};

use crate::format::error::OpenError;
use crate::format::MAX_XML_NODES;

use super::parse::parse_artwork;

// Exports must not expose NoSVG ids or metadata; comments are removed so editor-private payload cannot leak into plain SVG.
pub fn validate_clean_svg(xml: &str) -> Result<(), OpenError> {
    parse_artwork(xml)?;
    let options = ParsingOptions {
        allow_dtd: false,
        nodes_limit: MAX_XML_NODES,
        entity_resolver: None,
    };
    let doc = Document::parse_with_options(xml, options).map_err(|error| {
        OpenError::svg_error(format!("exported SVG is not well-formed XML: {error}"))
    })?;
    for node in doc.descendants() {
        if node.is_comment() {
            return Err(OpenError::svg_error(
                "exported SVG contains a comment; editor-private comments are not portable",
            ));
        }
        if !node.is_element() {
            continue;
        }
        if node.tag_name().name().eq_ignore_ascii_case("metadata") {
            return Err(OpenError::svg_error(
                "exported SVG contains editor metadata",
            ));
        }
        if node.attributes().any(|attribute| {
            attribute
                .name()
                .to_ascii_lowercase()
                .starts_with("data-nosvg-")
        }) {
            return Err(OpenError::svg_error(
                "exported SVG contains a private NoSVG attribute",
            ));
        }
    }
    Ok(())
}
