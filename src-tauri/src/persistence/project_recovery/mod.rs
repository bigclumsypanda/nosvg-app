// Diagnostics never embed canonical paths, only project ids and generic messages.

use serde::{Deserialize, Serialize};

pub const PROJECT_RECOVERY_SCHEMA_VERSION: u32 = 1;

pub const PROJECT_RECOVERY_DIR: &str = "recovery";

pub const MAX_PROJECT_RECOVERY_RECORDS: usize = 64;
pub const MAX_PROJECT_RECOVERY_AGE_SECS: i64 = 30 * 24 * 3600;
pub const MAX_PROJECT_RECOVERY_TOTAL_BYTES: u64 = 256 * 1024 * 1024;

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ProjectRecoveryMeta {
    pub schema: u32,
    pub project_id: String,
    pub project_name: String,
    pub revision: u64,
    pub persisted_revision: u64,
    pub snapshot_at: String,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub canonical_path: Option<String>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub enum ProjectRecoveryError {
    InvalidProjectId,
    Io(String),
}

impl std::fmt::Display for ProjectRecoveryError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            ProjectRecoveryError::InvalidProjectId => write!(f, "invalid recovery project id"),
            ProjectRecoveryError::Io(message) => f.write_str(message),
        }
    }
}

impl std::error::Error for ProjectRecoveryError {}

#[derive(Debug, Clone, PartialEq, Serialize)]
pub struct ProjectRecoveryScan {
    pub records: Vec<ProjectRecoveryMeta>,
    pub diagnostics: Vec<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
pub struct ProjectRetentionReport {
    pub removed: usize,
    pub remaining: usize,
}

mod files;
mod retention;
mod store;

pub use retention::run_project_retention;
pub use store::{
    delete_project_recovery, list_project_recovery, open_project_recovery, retire_project_recovery,
    write_project_recovery, OpenedProjectRecovery, WriteProjectRecoveryRequest,
};
