use std::collections::BTreeMap;

use crate::format::error::{CompatibilityWarning, OpenMode};
use crate::format::manifest::Manifest;

mod hash;
mod open;
mod preview;
mod serialize;

pub(crate) use hash::sha256_hex;
pub use open::open;
pub(crate) use open::reconcile_manifest_with_artwork;
pub use serialize::serialize;

#[allow(clippy::large_enum_variant)]
#[derive(Debug, Clone, PartialEq)]
pub enum OpenResult {
    Current(NoSvgDocument),
    // Newer format version: open read-only, no migration or validation, never saved over or downgraded.
    FutureVersion {
        version: u32,
        artwork: Option<String>,
        preview: Option<Vec<u8>>,
        references: BTreeMap<String, Vec<u8>>,
        warnings: Vec<CompatibilityWarning>,
    },
}

impl OpenResult {
    pub fn mode(&self) -> OpenMode {
        match self {
            OpenResult::Current(_) => OpenMode::ReadWrite,
            OpenResult::FutureVersion { .. } => OpenMode::ReadOnly,
        }
    }
}

#[derive(Debug, Clone, PartialEq)]
pub struct NoSvgDocument {
    pub version: u32,
    pub manifest: Manifest,
    pub artwork: String,
    pub preview: Option<Vec<u8>>,
    pub references: BTreeMap<String, Vec<u8>>,
    pub warnings: Vec<CompatibilityWarning>,
}

#[cfg(test)]
mod tests;
