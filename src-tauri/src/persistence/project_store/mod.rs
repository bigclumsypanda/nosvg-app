use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::format::manifest::Manifest;
use crate::format::project::manifest::ProjectManifest;
use crate::format::project::ProjectReferenceEntries;
use crate::persistence::fingerprint::FileFingerprint;

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedProjectFrame {
    pub manifest: Manifest,
    pub artwork: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub preview: Option<Vec<u8>>,
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub references: BTreeMap<String, Vec<u8>>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedProjectPayload {
    pub manifest: ProjectManifest,
    pub frames: BTreeMap<String, OpenedProjectFrame>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub instructions: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub skills_index: Option<String>,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub skill_bodies: BTreeMap<String, String>,
    #[serde(default, skip_serializing_if = "BTreeMap::is_empty")]
    pub skill_resources: BTreeMap<String, BTreeMap<String, String>>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub mcp: Option<String>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub agent_settings: Option<String>,
    #[serde(default, skip_serializing_if = "ProjectReferenceEntries::is_empty")]
    pub references: ProjectReferenceEntries,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub files_index: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedProject {
    pub path: String,
    pub project: OpenedProjectPayload,
    pub fingerprint: FileFingerprint,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveProjectFrame {
    pub manifest: serde_json::Value,
    pub artwork: String,
    #[serde(default)]
    pub preview: Option<Vec<u8>>,
    #[serde(default)]
    pub references: BTreeMap<String, Vec<u8>>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveProjectRequest {
    pub path: String,
    pub revision: u64,
    pub manifest: serde_json::Value,
    pub frames: BTreeMap<String, SaveProjectFrame>,
    #[serde(default)]
    pub instructions: Option<String>,
    #[serde(default)]
    pub skills_index: Option<String>,
    #[serde(default)]
    pub skill_bodies: BTreeMap<String, String>,
    #[serde(default)]
    pub skill_resources: BTreeMap<String, BTreeMap<String, String>>,
    #[serde(default)]
    pub mcp: Option<String>,
    #[serde(default)]
    pub agent_settings: Option<String>,
    #[serde(default)]
    pub references: ProjectReferenceEntries,
    #[serde(default)]
    pub files_index: Option<String>,
    #[serde(default)]
    pub source_path: Option<String>,
    #[serde(default)]
    pub expected_fingerprint: Option<FileFingerprint>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedProject {
    pub path: String,
    pub size_bytes: u64,
    pub revision: u64,
    pub fingerprint: FileFingerprint,
    pub missing_files: Vec<String>,
}

mod open;
mod save;

pub use open::open_project_file;
pub use save::save_project_file;

#[cfg(test)]
mod tests;
