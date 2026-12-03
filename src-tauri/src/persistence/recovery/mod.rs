use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

pub const RECOVERY_SCHEMA_VERSION: u32 = 1;

const RECOVERY_DIR: &str = "recovery";

pub const MAX_RECOVERY_RECORDS: usize = 64;
pub const MAX_RECOVERY_AGE_SECS: i64 = 30 * 24 * 3600;
pub const MAX_RECOVERY_TOTAL_BYTES: u64 = 256 * 1024 * 1024;
const MAX_RECOVERY_RECORD_BYTES: u64 = 64 * 1024 * 1024;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct RecoveryRecord {
    pub schema: u32,
    pub document_id: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub canonical_path: Option<String>,
    pub revision: u64,
    pub persisted_revision: u64,
    pub saved_at: String,
    pub snapshot_at: String,
    pub manifest: serde_json::Value,
    pub artwork: String,
    #[serde(default)]
    pub preview: Option<Vec<u8>>,
    #[serde(default)]
    pub references: BTreeMap<String, Vec<u8>>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum RecoveryError {
    InvalidDocumentId,
    Io(String),
    RetireFailed(String),
}

impl std::fmt::Display for RecoveryError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            RecoveryError::InvalidDocumentId => write!(f, "invalid recovery document id"),
            RecoveryError::Io(message) => f.write_str(message),
            RecoveryError::RetireFailed(message) => f.write_str(message),
        }
    }
}

impl std::error::Error for RecoveryError {}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct RecoveryScan {
    pub records: Vec<RecoveryRecord>,
    pub diagnostics: Vec<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct RetentionReport {
    pub removed: usize,
    pub remaining: usize,
}

mod files;
mod retention;
mod store;

pub use retention::run_retention;
pub use store::{delete_recovery, list_recovery, retire_recovery, write_recovery};

#[cfg(test)]
mod tests;
