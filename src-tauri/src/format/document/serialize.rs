use crate::format::container::{write_container, ContainerEntries};
use crate::format::error::OpenError;

use super::NoSvgDocument;

pub fn serialize(document: &NoSvgDocument) -> Result<Vec<u8>, OpenError> {
    let manifest_json = serde_json::to_string_pretty(&document.manifest).map_err(|error| {
        OpenError::invalid_archive(format!("cannot serialize manifest: {error}"))
    })?;
    let entries = ContainerEntries {
        manifest: format!("{manifest_json}\n"),
        artwork: document.artwork.clone(),
        preview: document.preview.clone(),
        references: document.references.clone(),
    };
    write_container(&entries)
}
