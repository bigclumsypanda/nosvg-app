pub mod container;
pub mod document;
pub mod error;
pub mod fixtures;
pub mod manifest;
pub mod migrate;
pub mod project;
pub mod sorting;
pub mod svg;

pub const FORMAT_ID: &str = "nosvg/document";

pub const CURRENT_FORMAT_VERSION: u32 = 1;

pub const MAX_ARCHIVE_BYTES: usize = 64 * 1024 * 1024;

pub const MAX_ENTRY_COUNT: usize = 1024;

pub const MAX_INDIVIDUAL_UNCOMPRESSED: usize = 32 * 1024 * 1024;

pub const MAX_TOTAL_UNCOMPRESSED: usize = 64 * 1024 * 1024;

pub const MAX_PROJECT_ARCHIVE_BYTES: usize = 512 * 1024 * 1024;

pub const MAX_PROJECT_ENTRY_COUNT: usize = 2048;

pub const MAX_PROJECT_TOTAL_UNCOMPRESSED: usize = 384 * 1024 * 1024;

pub const MAX_ENTRY_NAME_BYTES: usize = 255;

pub const MAX_ENTRY_DEPTH: usize = 2;

pub const MAX_XML_NODES: u32 = 200_000;

pub const MAX_XML_DEPTH: usize = 256;

pub const MAX_PLAIN_SVG_BYTES: usize = 16 * 1024 * 1024;

pub(crate) const MAX_REFERENCE_NAME_BYTES: usize = 64;

pub(crate) fn is_reference_name(name: &str) -> bool {
    if name.is_empty() || name.len() > MAX_REFERENCE_NAME_BYTES {
        return false;
    }
    let mut chars = name.chars();
    match chars.next() {
        Some(first) if first.is_ascii_lowercase() && first.is_ascii_alphanumeric() => {}
        _ => return false,
    }
    chars.all(|c| c.is_ascii_lowercase() || c.is_ascii_digit() || c == '.' || c == '_' || c == '-')
}
