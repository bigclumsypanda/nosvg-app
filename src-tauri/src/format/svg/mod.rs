use crate::format::manifest::ViewBox;

pub const SVG_NAMESPACE: &str = "http://www.w3.org/2000/svg";

pub const DATA_NOSVG_ID: &str = "data-nosvg-id";

#[derive(Debug, Clone, PartialEq)]
pub struct Artwork {
    pub canonical: String,
    pub managed_ids: Vec<String>,
    pub root_view_box: Option<ViewBox>,
}

mod canonical;
mod parse;
mod validate;

pub use canonical::canonical_xml;
pub use parse::parse_artwork;
pub use validate::validate_clean_svg;

#[cfg(test)]
mod tests;
