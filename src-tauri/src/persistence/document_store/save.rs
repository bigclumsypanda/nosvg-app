use std::path::Path;

use crate::filesystem::read_binary_file;
use crate::format::document::{open, serialize, NoSvgDocument, OpenResult};
use crate::format::manifest::Manifest;
use crate::format::MAX_ARCHIVE_BYTES;
use crate::persistence::fingerprint::fingerprint_file;

use super::{CommitFn, DocumentStoreError, SaveDocumentRequest, SavedDocument};

pub fn save_document(
    resolved: &Path,
    request: &SaveDocumentRequest,
    commit: &CommitFn<'_>,
) -> Result<SavedDocument, DocumentStoreError> {
    let manifest: Manifest = serde_json::from_value(request.manifest.clone()).map_err(|error| {
        DocumentStoreError::schema_issue(
            "manifest",
            format!("manifest is not valid for the current schema: {error}"),
        )
    })?;
    let issues = manifest.validate();
    if !issues.is_empty() {
        return Err(DocumentStoreError::SchemaError { issues });
    }

    let document = NoSvgDocument {
        version: crate::format::CURRENT_FORMAT_VERSION,
        manifest,
        artwork: request.artwork.clone(),
        preview: request.preview.clone(),
        references: request.references.clone(),
        warnings: Vec::new(),
    };
    let bytes = serialize(&document).map_err(|error| DocumentStoreError::SerializeFailed {
        message: format!("cannot serialize the document container: {error}"),
    })?;

    match open(&bytes) {
        Ok(OpenResult::Current(_)) => {}
        Ok(OpenResult::FutureVersion { .. }) => {
            return Err(DocumentStoreError::SelfValidation {
                message: "generated container opened as a future format version".into(),
            })
        }
        Err(error) => {
            return Err(DocumentStoreError::SelfValidation {
                message: format!("generated container failed validation: {error}"),
            })
        }
    }

    if existing_is_future_version(resolved) {
        return Err(DocumentStoreError::SelfValidation {
            message: "refusing to overwrite a newer format version with current-version content"
                .into(),
        });
    }

    // Verify the fingerprint right before overwriting: a mismatch is an external change; an unreadable target fails conservatively.
    if let Some(expected) = &request.expected_fingerprint {
        match fingerprint_file(resolved) {
            Ok(current) if expected.matches(&current) => {}
            Ok(current) => {
                return Err(DocumentStoreError::ExternalConflict {
                    modified_at: current.modified_at,
                    size_bytes: current.size_bytes,
                    sha256: current.sha256,
                })
            }
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
                return Err(DocumentStoreError::TargetMissing {
                    message: "the document's file was deleted or moved while it was open; \
                              save it to a new path with Save As"
                        .into(),
                })
            }
            Err(error) => return Err(DocumentStoreError::save_io(&error)),
        }
    }

    commit(resolved, &bytes).map_err(|error| DocumentStoreError::save_io(&error))?;

    let fingerprint =
        fingerprint_file(resolved).map_err(|error| DocumentStoreError::save_io(&error))?;

    Ok(SavedDocument {
        path: resolved.to_string_lossy().into_owned(),
        size_bytes: bytes.len() as u64,
        revision: request.revision,
        fingerprint,
    })
}

fn existing_is_future_version(resolved: &Path) -> bool {
    let Ok((bytes, _)) = read_binary_file(resolved, Some(MAX_ARCHIVE_BYTES as u64)) else {
        return false;
    };
    matches!(open(&bytes), Ok(OpenResult::FutureVersion { .. }))
}
