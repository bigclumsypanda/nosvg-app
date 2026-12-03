use std::collections::BTreeMap;

use serde::{Deserialize, Serialize};

use crate::filesystem::{atomic_write, read_binary_file};
use crate::format::manifest::Manifest;
use crate::format::project::files::{parse_files_index, ProjectFileEntries};
use crate::format::project::manifest::parse_manifest_value;
use crate::format::project::migrate::lowest_format_version;
use crate::format::project::open::open_project;
use crate::format::project::write::write_project;
use crate::format::project::ProjectReferenceEntries;
use crate::format::svg::parse_artwork;
use crate::format::MAX_PROJECT_ARCHIVE_BYTES;
use crate::security::path_guard::PathGuard;

use super::files::{
    ensure_project_dir, is_quarantined_name, project_dir, quarantine_project_dir, read_meta_file,
    recovery_root, write_meta_file, META_NAME, SNAPSHOT_NAME,
};
use super::{
    ProjectRecoveryError, ProjectRecoveryMeta, ProjectRecoveryScan, PROJECT_RECOVERY_SCHEMA_VERSION,
};

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryProjectFrame {
    pub manifest: serde_json::Value,
    pub artwork: String,
    #[serde(default)]
    pub preview: Option<Vec<u8>>,
    #[serde(default)]
    pub references: BTreeMap<String, Vec<u8>>,
}

#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WriteProjectRecoveryRequest {
    pub revision: u64,
    pub persisted_revision: u64,
    #[serde(default)]
    pub canonical_path: Option<String>,
    pub manifest: serde_json::Value,
    pub frames: BTreeMap<String, RecoveryProjectFrame>,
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
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedRecoveryFrame {
    pub manifest: Manifest,
    pub artwork: String,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub preview: Option<Vec<u8>>,
    #[serde(skip_serializing_if = "BTreeMap::is_empty")]
    pub references: BTreeMap<String, Vec<u8>>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenedRecoveryPayload {
    pub manifest: crate::format::project::manifest::ProjectManifest,
    pub frames: BTreeMap<String, OpenedRecoveryFrame>,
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
pub struct OpenedProjectRecovery {
    pub project: OpenedRecoveryPayload,
    pub meta: ProjectRecoveryMeta,
}

fn store_error(message: String) -> ProjectRecoveryError {
    ProjectRecoveryError::Io(message)
}

fn format_issues_preview(issues: &[crate::format::error::SchemaIssue]) -> String {
    issues
        .iter()
        .take(3)
        .map(|issue| format!("{}: {}", issue.location, issue.message))
        .collect::<Vec<_>>()
        .join("; ")
}

// Write the snapshot first, then the metadata pointing at that valid snapshot revision.
pub fn write_project_recovery(
    guard: &PathGuard,
    request: &WriteProjectRecoveryRequest,
) -> Result<ProjectRecoveryMeta, ProjectRecoveryError> {
    let mut manifest = parse_manifest_value(request.manifest.clone())
        .map_err(|error| store_error(format!("project manifest is not serializable: {error}")))?;
    let files = recovery_files(request.files_index.as_deref())?;

    manifest.format.version = lowest_format_version(files.index.is_some());

    let manifest_text = serde_json::to_string(&manifest)
        .map_err(|error| store_error(format!("project manifest is not serializable: {error}")))?;

    let mut frames: BTreeMap<String, (String, String)> = BTreeMap::new();
    let mut previews: BTreeMap<String, Vec<u8>> = BTreeMap::new();
    let mut references: BTreeMap<(String, String), Vec<u8>> = BTreeMap::new();

    for (id, frame) in &request.frames {
        let frame_manifest: Manifest =
            serde_json::from_value(frame.manifest.clone()).map_err(|error| {
                store_error(format!(
                    "frame manifest is not valid for the current schema: {error}"
                ))
            })?;
        let issues = frame_manifest.validate();

        if !issues.is_empty() {
            return Err(store_error(format!(
                "frame manifest has {} schema issues: {}",
                issues.len(),
                format_issues_preview(&issues),
            )));
        }

        let frame_manifest_text = serde_json::to_string(&frame_manifest)
            .map_err(|error| store_error(format!("frame manifest is not serializable: {error}")))?;
        parse_artwork(&frame.artwork)
            .map_err(|error| store_error(format!("frame artwork is not valid: {error}")))?;
        frames.insert(id.clone(), (frame_manifest_text, frame.artwork.clone()));

        if let Some(preview) = &frame.preview {
            previews.insert(id.clone(), preview.clone());
        }

        for (asset, bytes) in &frame.references {
            references.insert((id.clone(), asset.clone()), bytes.clone());
        }
    }

    let bytes = write_project(
        &manifest_text,
        &frames,
        &previews,
        &references,
        request.instructions.as_deref(),
        request.skills_index.as_deref(),
        &request.skill_bodies,
        &request.skill_resources,
        request.mcp.as_deref(),
        request.agent_settings.as_deref(),
        &request.references,
        &files,
    )
    .map_err(|error| store_error(format!("cannot serialize the project container: {error}")))?;

    match open_project(&bytes) {
        Ok(_) => {}
        Err(error) => {
            return Err(store_error(format!(
                "generated recovery container failed validation: {error}"
            )))
        }
    }

    let project_id = manifest.project.id.clone();
    let project_name = manifest.project.name.clone();
    let dir = ensure_project_dir(guard, "project_recovery.write", &project_id)?;
    atomic_write(&dir.join(SNAPSHOT_NAME), &bytes)
        .map_err(|error| store_error(format!("cannot write recovery snapshot: {error}")))?;

    let meta = ProjectRecoveryMeta {
        schema: PROJECT_RECOVERY_SCHEMA_VERSION,
        project_id: project_id.clone(),
        project_name,
        revision: request.revision,
        persisted_revision: request.persisted_revision,
        snapshot_at: crate::persistence::fingerprint::rfc3339_now(),
        canonical_path: request.canonical_path.clone(),
    };
    write_meta_file(&dir.join(META_NAME), &meta)?;

    Ok(meta)
}

fn recovery_files(index: Option<&str>) -> Result<ProjectFileEntries, ProjectRecoveryError> {
    let Some(index) = index else {
        return Ok(ProjectFileEntries::default());
    };

    let records = parse_files_index(index)
        .map_err(|error| store_error(format!("file index is not valid: {error}")))?;

    Ok(ProjectFileEntries {
        index: (!records.is_empty()).then(|| index.to_string()),
        blobs: Default::default(),
    })
}

pub fn open_project_recovery(
    guard: &PathGuard,
    project_id: &str,
) -> Result<OpenedProjectRecovery, ProjectRecoveryError> {
    let dir = project_dir(guard, "project_recovery.open", project_id)?;
    let meta = read_meta_file(&dir.join(META_NAME))?
        .ok_or_else(|| store_error("recovery snapshot is missing metadata".to_string()))?;

    if meta.project_id != project_id {
        return Err(store_error(
            "recovery metadata does not match the requested project".to_string(),
        ));
    }

    let (bytes, _) = read_binary_file(
        &dir.join(SNAPSHOT_NAME),
        Some(MAX_PROJECT_ARCHIVE_BYTES as u64),
    )
    .map_err(|error| store_error(format!("cannot read recovery snapshot: {error}")))?;
    let document = open_project(&bytes)
        .map_err(|error| store_error(format!("recovery snapshot is invalid: {error}")))?;

    let mut frames = BTreeMap::new();

    for (id, frame) in document.frames {
        let parsed: Manifest = serde_json::from_str(&frame.manifest)
            .map_err(|error| store_error(format!("frame manifest is not valid: {error}")))?;
        frames.insert(
            id,
            OpenedRecoveryFrame {
                manifest: parsed,
                artwork: frame.artwork,
                preview: frame.preview,
                references: frame.references,
            },
        );
    }

    Ok(OpenedProjectRecovery {
        project: OpenedRecoveryPayload {
            manifest: document.manifest,
            frames,
            instructions: document.instructions,
            skills_index: document.skills_index,
            skill_bodies: document.skill_bodies,
            skill_resources: document.skill_resources,
            mcp: document.mcp,
            agent_settings: document.agent_settings,
            references: document.references,
            files_index: document.files.index,
        },
        meta,
    })
}

pub fn list_project_recovery(
    guard: &PathGuard,
) -> Result<ProjectRecoveryScan, ProjectRecoveryError> {
    let root = recovery_root(guard, "project_recovery.list")?;
    let mut records = Vec::new();
    let mut diagnostics = Vec::new();

    let mut entries = match crate::filesystem::read_directory(&root) {
        Ok(entries) => entries
            .into_iter()
            .filter(|entry| entry.kind == crate::filesystem::DirectoryEntryKind::Directory)
            .map(|entry| entry.name.to_string_lossy().into_owned())
            .collect::<Vec<String>>(),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            return Ok(ProjectRecoveryScan {
                records,
                diagnostics,
            })
        }
        Err(error) => return Err(store_error(format!("cannot scan recovery area: {error}"))),
    };
    entries.sort();

    for project_id in entries {
        if is_quarantined_name(&project_id) {
            continue;
        }

        let dir = root.join(&project_id);
        let meta = match read_meta_file(&dir.join(META_NAME)) {
            Ok(Some(meta)) => meta,
            Ok(None) => {
                quarantine_project_dir(&root, &project_id);
                diagnostics.push(format!(
                    "project recovery '{project_id}' was ignored: missing metadata"
                ));
                continue;
            }
            Err(error) => {
                quarantine_project_dir(&root, &project_id);
                diagnostics.push(format!(
                    "project recovery '{project_id}' was ignored: {error}"
                ));
                continue;
            }
        };

        match read_binary_file(
            &dir.join(SNAPSHOT_NAME),
            Some(MAX_PROJECT_ARCHIVE_BYTES as u64),
        ) {
            Ok((bytes, _)) => match open_project(&bytes) {
                Ok(_) => records.push(meta),
                Err(error) => {
                    quarantine_project_dir(&root, &project_id);
                    diagnostics.push(format!(
                        "project recovery '{project_id}' was ignored: {error}"
                    ));
                }
            },
            Err(error) => {
                quarantine_project_dir(&root, &project_id);
                diagnostics.push(format!(
                    "project recovery '{project_id}' was ignored: cannot read snapshot: {error}"
                ));
            }
        }
    }

    Ok(ProjectRecoveryScan {
        records,
        diagnostics,
    })
}

// Retire only revisions actually persisted; newer snapshots survive.
pub fn retire_project_recovery(
    guard: &PathGuard,
    project_id: &str,
    persisted_revision: u64,
) -> Result<(), ProjectRecoveryError> {
    let dir = project_dir(guard, "project_recovery.retire", project_id)?;

    if let Ok(Some(meta)) = read_meta_file(&dir.join(META_NAME)) {
        if meta.revision > persisted_revision {
            return Ok(());
        }
    }

    match std::fs::remove_dir_all(&dir) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(store_error(format!(
            "cannot retire recovery snapshot: {error}"
        ))),
    }
}

pub fn delete_project_recovery(
    guard: &PathGuard,
    project_id: &str,
) -> Result<(), ProjectRecoveryError> {
    let dir = project_dir(guard, "project_recovery.delete", project_id)?;

    match std::fs::remove_dir_all(&dir) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(store_error(format!(
            "cannot remove recovery snapshot: {error}"
        ))),
    }
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::security::path_guard::PathGuard;
    use std::path::{Path, PathBuf};

    struct TempDir(PathBuf);

    impl TempDir {
        fn new(tag: &str) -> Self {
            let dir = std::env::temp_dir().join(format!(
                "nosvg-project-recovery-{tag}-{}-{}",
                std::process::id(),
                std::time::SystemTime::now()
                    .duration_since(std::time::UNIX_EPOCH)
                    .unwrap()
                    .as_nanos()
            ));
            std::fs::create_dir_all(&dir).expect("temp dir must be creatable");
            TempDir(dir)
        }

        fn path(&self) -> &Path {
            &self.0
        }
    }

    impl Drop for TempDir {
        fn drop(&mut self) {
            let _ = std::fs::remove_dir_all(&self.0);
        }
    }

    fn guard_with_app_data(dir: &Path) -> PathGuard {
        PathGuard::new(Some(dir.to_path_buf()), None)
    }

    fn manifest_text() -> serde_json::Value {
        serde_json::from_str(
            r#"{"format":{"id":"nosvg/project","version":2},"project":{"id":"550e8400-e29b-41d4-a716-446655440000","name":"Site","createdAt":"2026-09-16T00:00:00Z","updatedAt":"2026-09-16T00:00:00Z"},"packs":[{"id":"550e8400-e29b-41d4-a716-446655440001","name":"Main","frameOrder":["550e8400-e29b-41d4-a716-446655440002"],"settings":{}}],"frames":[{"id":"550e8400-e29b-41d4-a716-446655440002","packId":"550e8400-e29b-41d4-a716-446655440001","name":"Hero","rect":{"x":0,"y":0,"width":800,"height":600},"background":{"mode":"transparent"},"settings":{}}],"projectSettings":{}}"#,
        )
        .unwrap()
    }

    fn frame_manifest() -> serde_json::Value {
        serde_json::from_str(
            r#"{"format":{"id":"nosvg/document","version":1},"document":{"uuid":"550e8400-e29b-41d4-a716-446655440002","name":"Hero","createdAt":"2026-09-16T00:00:00Z","updatedAt":"2026-09-16T00:00:00Z"},"canvas":{"viewBox":{"minX":0,"minY":0,"width":800,"height":600},"width":800,"height":600,"preserveAspectRatio":"xMidYMid meet","units":"px"},"layers":{"base":{"name":"Hero"}}}"#,
        )
        .unwrap()
    }

    fn write_request(revision: u64, persisted: u64) -> WriteProjectRecoveryRequest {
        let mut frames = BTreeMap::new();
        frames.insert(
            "550e8400-e29b-41d4-a716-446655440002".to_string(),
            RecoveryProjectFrame {
                manifest: frame_manifest(),
                artwork: "<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 800 600\"><g data-nosvg-id=\"base\"/></svg>".to_string(),
                preview: None,
                references: BTreeMap::new(),
            },
        );

        WriteProjectRecoveryRequest {
            revision,
            persisted_revision: persisted,
            canonical_path: Some("/mem/site.nosvg".to_string()),
            manifest: manifest_text(),
            frames,
            instructions: None,
            skills_index: None,
            skill_bodies: BTreeMap::new(),
            skill_resources: BTreeMap::new(),
            mcp: None,
            agent_settings: None,
            references: ProjectReferenceEntries::default(),
            files_index: None,
        }
    }

    #[test]
    fn write_open_list_retire_round_trip() {
        let dir = TempDir::new("round-trip");
        let guard = guard_with_app_data(dir.path());
        let id = "550e8400-e29b-41d4-a716-446655440000";

        write_project_recovery(&guard, &write_request(5, 1)).expect("write");
        let opened = open_project_recovery(&guard, id).expect("open");
        assert_eq!(opened.meta.revision, 5);
        assert_eq!(opened.meta.persisted_revision, 1);

        let scan = list_project_recovery(&guard).expect("list");
        assert_eq!(scan.records.len(), 1);
        assert!(scan.diagnostics.is_empty());

        retire_project_recovery(&guard, id, 3).expect("retire partial");
        assert_eq!(
            list_project_recovery(&guard).expect("list").records.len(),
            1
        );

        retire_project_recovery(&guard, id, 5).expect("retire full");
        assert!(list_project_recovery(&guard)
            .expect("list")
            .records
            .is_empty());
    }

    #[test]
    fn duplicate_parameter_ids_fail_with_locations() {
        let dir = TempDir::new("duplicate-ids");
        let guard = guard_with_app_data(dir.path());
        let mut request = write_request(2, 1);
        let manifest: serde_json::Value = serde_json::from_str(
            r##"{"format":{"id":"nosvg/document","version":1},"document":{"uuid":"550e8400-e29b-41d4-a716-446655440002","name":"Hero","createdAt":"2026-09-16T00:00:00Z","updatedAt":"2026-09-16T00:00:00Z"},"canvas":{"viewBox":{"minX":0,"minY":0,"width":800,"height":600},"width":800,"height":600,"preserveAspectRatio":"xMidYMid meet","units":"px"},"layers":{"a":{"name":"A","params":[{"id":"shared","name":"Shared","kind":"color","default":"#FF0000","bindings":[{"kind":"attribute","element":"a-shape","attribute":"fill"}]}]},"b":{"name":"B","params":[{"id":"shared","name":"Shared","kind":"color","default":"#00FF00","bindings":[{"kind":"attribute","element":"b-shape","attribute":"fill"}]}]}}}"##,
        )
        .unwrap();

        request
            .frames
            .get_mut("550e8400-e29b-41d4-a716-446655440002")
            .expect("frame exists")
            .manifest = manifest;

        let error = write_project_recovery(&guard, &request).expect_err("duplicate ids must fail");
        let message = format!("{error}");

        assert!(message.contains("1 schema issues"), "got: {message}");
        assert!(
            message.contains("duplicate parameter id 'shared'"),
            "got: {message}"
        );
    }

    #[test]
    fn corrupt_snapshot_is_quarantined_with_diagnostic() {
        let dir = TempDir::new("quarantine");
        let guard = guard_with_app_data(dir.path());

        write_project_recovery(&guard, &write_request(2, 1)).expect("write valid");
        let root = super::super::files::recovery_root(&guard, "test").expect("root");
        let victim = root
            .join("550e8400-e29b-41d4-a716-446655440000")
            .join("snapshot.nosvg");
        std::fs::write(&victim, b"not a zip").expect("corrupt snapshot");

        let scan = list_project_recovery(&guard).expect("list must not crash");
        assert!(scan.records.is_empty());
        assert_eq!(scan.diagnostics.len(), 1);
        assert!(scan.diagnostics[0].contains("550e8400"));
    }
}
