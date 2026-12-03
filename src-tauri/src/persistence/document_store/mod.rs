// Error messages never embed the full path: log and telemetry output stays path-free.
use std::collections::BTreeMap;
use std::io;
use std::path::Path;

use serde::{Deserialize, Serialize};

use crate::format::error::{CompatibilityWarning, OpenError, OpenMode, SchemaIssue};
use crate::format::manifest::Manifest;
use crate::persistence::fingerprint::FileFingerprint;

pub type CommitFn<'a> = dyn Fn(&Path, &[u8]) -> io::Result<()> + 'a;

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "kind", rename_all = "snake_case")]
pub enum DocumentStoreError {
    InvalidArchive {
        message: String,
    },
    SchemaError {
        issues: Vec<SchemaIssue>,
    },
    SvgError {
        message: String,
    },
    MissingResource {
        name: String,
    },
    OpenIo {
        message: String,
    },
    SerializeFailed {
        message: String,
    },
    SelfValidation {
        message: String,
    },
    SaveIo {
        #[serde(rename = "ioKind")]
        io_kind: String,
        message: String,
    },
    Service {
        message: String,
    },
    Security(crate::security::error::SecurityError),
    ExternalConflict {
        #[serde(rename = "modifiedAt")]
        modified_at: String,
        #[serde(rename = "sizeBytes")]
        size_bytes: u64,
        sha256: String,
    },
    TargetMissing {
        message: String,
    },
}

impl DocumentStoreError {
    pub fn schema_issue(location: impl Into<String>, message: impl Into<String>) -> Self {
        DocumentStoreError::SchemaError {
            issues: vec![SchemaIssue {
                location: location.into(),
                message: message.into(),
            }],
        }
    }

    pub fn service(message: impl Into<String>) -> Self {
        DocumentStoreError::Service {
            message: message.into(),
        }
    }

    pub fn save_io(error: &io::Error) -> Self {
        DocumentStoreError::SaveIo {
            io_kind: io_kind_tag(error.kind()).to_string(),
            message: format!("cannot commit the document to disk: {error}"),
        }
    }
}

impl From<OpenError> for DocumentStoreError {
    fn from(error: OpenError) -> Self {
        match error {
            OpenError::InvalidArchive { message } => DocumentStoreError::InvalidArchive { message },
            OpenError::SchemaError { issues } => DocumentStoreError::SchemaError { issues },
            OpenError::SvgError { message } => DocumentStoreError::SvgError { message },
            OpenError::MissingResource { name } => DocumentStoreError::MissingResource { name },
        }
    }
}

impl From<crate::security::error::CommandError> for DocumentStoreError {
    fn from(error: crate::security::error::CommandError) -> Self {
        match error {
            crate::security::error::CommandError::Security(security) => {
                DocumentStoreError::Security(security)
            }
            crate::security::error::CommandError::Service(service) => DocumentStoreError::Service {
                message: service.message,
            },
            crate::security::error::CommandError::Render(render) => DocumentStoreError::Service {
                message: format!(
                    "native render failed ({:?}): {}",
                    render.code, render.message
                ),
            },
        }
    }
}

impl std::fmt::Display for DocumentStoreError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            DocumentStoreError::InvalidArchive { message } => {
                write!(f, "invalid archive: {message}")
            }
            DocumentStoreError::SchemaError { issues } => {
                write!(f, "schema error ({} issue(s))", issues.len())
            }
            DocumentStoreError::SvgError { message } => write!(f, "svg error: {message}"),
            DocumentStoreError::MissingResource { name } => write!(f, "missing resource: {name}"),
            DocumentStoreError::OpenIo { message } => write!(f, "open failed: {message}"),
            DocumentStoreError::SerializeFailed { message } => {
                write!(f, "serialization failed: {message}")
            }
            DocumentStoreError::SelfValidation { message } => {
                write!(f, "generated container failed validation: {message}")
            }
            DocumentStoreError::SaveIo { io_kind, message } => {
                write!(f, "save failed ({io_kind}): {message}")
            }
            DocumentStoreError::Service { message } => f.write_str(message),
            DocumentStoreError::Security(security) => {
                write!(f, "[{}] {}", security.code, security.message)
            }
            DocumentStoreError::ExternalConflict { .. } => {
                write!(f, "the file changed outside NoSVG since it was last loaded")
            }
            DocumentStoreError::TargetMissing { message } => write!(f, "{message}"),
        }
    }
}

impl std::error::Error for DocumentStoreError {}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedDocument {
    pub path: String,
    pub mode: OpenMode,
    pub document: OpenedDocumentPayload,
    pub fingerprint: FileFingerprint,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedDocumentPayload {
    pub version: u32,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub manifest: Option<Manifest>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub artwork: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub preview: Option<Vec<u8>>,
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub references: BTreeMap<String, Vec<u8>>,
    pub warnings: Vec<CompatibilityWarning>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveDocumentRequest {
    pub path: String,
    pub revision: u64,
    pub manifest: serde_json::Value,
    pub artwork: String,
    #[serde(default)]
    pub preview: Option<Vec<u8>>,
    #[serde(default)]
    pub references: BTreeMap<String, Vec<u8>>,
    #[serde(default)]
    pub expected_fingerprint: Option<FileFingerprint>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedDocument {
    pub path: String,
    pub size_bytes: u64,
    pub revision: u64,
    pub fingerprint: FileFingerprint,
}

fn io_kind_tag(kind: io::ErrorKind) -> &'static str {
    match kind {
        io::ErrorKind::NotFound => "not_found",
        io::ErrorKind::PermissionDenied => "permission_denied",
        io::ErrorKind::StorageFull => "storage_full",
        io::ErrorKind::AlreadyExists => "already_exists",
        io::ErrorKind::InvalidInput => "invalid_input",
        _ => "other",
    }
}

mod open;
mod save;

pub use open::open_document;
pub use save::save_document;

#[cfg(test)]
mod tests;
