use std::collections::BTreeMap;

pub const MANIFEST_ENTRY: &str = "manifest.json";
pub const ARTWORK_ENTRY: &str = "artwork.svg";
pub const PREVIEW_ENTRY: &str = "preview.png";
pub const REFERENCES_DIR: &str = "references/";

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub(super) enum EntryKind {
    Manifest,
    Artwork,
    Preview,
    ReferencesDirectory,
    Reference,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct ContainerEntries {
    pub manifest: String,
    pub artwork: String,
    pub preview: Option<Vec<u8>>,
    pub references: BTreeMap<String, Vec<u8>>,
}

mod names;
mod read;
mod write;

pub use read::read_container;
pub use write::write_container;
