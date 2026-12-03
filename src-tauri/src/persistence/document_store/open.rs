use std::path::Path;

use crate::filesystem::read_binary_file;
use crate::format::document::{open, OpenResult};
use crate::format::error::OpenMode;
use crate::format::MAX_ARCHIVE_BYTES;
use crate::persistence::fingerprint::fingerprint_from_bytes;

use super::{DocumentStoreError, OpenedDocument, OpenedDocumentPayload};

pub fn open_document(resolved: &Path) -> Result<OpenedDocument, DocumentStoreError> {
    let (bytes, size) =
        read_binary_file(resolved, Some(MAX_ARCHIVE_BYTES as u64)).map_err(|error| {
            DocumentStoreError::OpenIo {
                message: format!("cannot read the document: {error}"),
            }
        })?;
    let metadata =
        std::fs::symlink_metadata(resolved).map_err(|error| DocumentStoreError::OpenIo {
            message: format!("cannot inspect the document: {error}"),
        })?;
    let fingerprint = fingerprint_from_bytes(
        resolved,
        &bytes,
        size,
        metadata.modified().unwrap_or(std::time::UNIX_EPOCH),
    );

    match open(&bytes) {
        Ok(OpenResult::Current(document)) => Ok(OpenedDocument {
            path: resolved.to_string_lossy().into_owned(),
            mode: OpenMode::ReadWrite,
            document: OpenedDocumentPayload {
                version: document.version,
                manifest: Some(document.manifest),
                artwork: Some(document.artwork),
                preview: document.preview,
                references: document.references,
                warnings: document.warnings,
            },
            fingerprint,
        }),
        Ok(OpenResult::FutureVersion {
            version,
            artwork,
            preview,
            references,
            warnings,
        }) => Ok(OpenedDocument {
            path: resolved.to_string_lossy().into_owned(),
            mode: OpenMode::ReadOnly,
            document: OpenedDocumentPayload {
                version,
                manifest: None,
                artwork,
                preview,
                references,
                warnings,
            },
            fingerprint,
        }),
        Err(error) => Err(error.into()),
    }
}
