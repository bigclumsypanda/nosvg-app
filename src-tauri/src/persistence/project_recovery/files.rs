use std::path::{Path, PathBuf};

use crate::filesystem::{atomic_write, ensure_directory, rename_noreplace};
use crate::security::path_guard::{PathGuard, ScopeKind};

use super::{ProjectRecoveryError, ProjectRecoveryMeta, PROJECT_RECOVERY_DIR};

pub(super) const SNAPSHOT_NAME: &str = "snapshot.nosvg";
pub(super) const META_NAME: &str = "meta.json";

fn is_safe_project_key(project_id: &str) -> bool {
    !project_id.is_empty()
        && project_id != "."
        && project_id != ".."
        && project_id.len() <= 64
        && project_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '_' || c == '-')
}

pub(super) fn project_dir(
    guard: &PathGuard,
    operation: &str,
    project_id: &str,
) -> Result<PathBuf, ProjectRecoveryError> {
    if !is_safe_project_key(project_id) {
        return Err(ProjectRecoveryError::InvalidProjectId);
    }

    let relative = format!("{PROJECT_RECOVERY_DIR}/{project_id}");
    guard
        .authorize_app_relative(&relative, operation, ScopeKind::AppData)
        .map_err(|error| ProjectRecoveryError::Io(format!("cannot resolve recovery path: {error}")))
}

pub(super) fn recovery_root(
    guard: &PathGuard,
    operation: &str,
) -> Result<PathBuf, ProjectRecoveryError> {
    guard
        .authorize_app_relative(PROJECT_RECOVERY_DIR, operation, ScopeKind::AppData)
        .map_err(|error| ProjectRecoveryError::Io(format!("cannot resolve recovery area: {error}")))
}

pub(super) fn ensure_project_dir(
    guard: &PathGuard,
    operation: &str,
    project_id: &str,
) -> Result<PathBuf, ProjectRecoveryError> {
    let dir = project_dir(guard, operation, project_id)?;
    ensure_directory(&dir).map_err(|error| {
        ProjectRecoveryError::Io(format!("cannot create recovery area: {error}"))
    })?;
    Ok(dir)
}

pub(super) fn read_meta_file(
    path: &Path,
) -> Result<Option<ProjectRecoveryMeta>, ProjectRecoveryError> {
    let (bytes, _) = match crate::filesystem::read_binary_file(path, Some(512 * 1024)) {
        Ok(read) => read,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
        Err(error) => {
            return Err(ProjectRecoveryError::Io(format!(
                "cannot read recovery metadata: {error}"
            )))
        }
    };
    let meta: ProjectRecoveryMeta = serde_json::from_slice(&bytes).map_err(|error| {
        ProjectRecoveryError::Io(format!("recovery metadata is not valid JSON: {error}"))
    })?;
    validate_meta(&meta)?;
    Ok(Some(meta))
}

pub(super) fn write_meta_file(
    path: &Path,
    meta: &ProjectRecoveryMeta,
) -> Result<(), ProjectRecoveryError> {
    validate_meta(meta)?;
    let json = serde_json::to_string_pretty(meta).map_err(|error| {
        ProjectRecoveryError::Io(format!("cannot serialize recovery metadata: {error}"))
    })?;
    atomic_write(path, json.as_bytes()).map_err(|error| {
        ProjectRecoveryError::Io(format!("cannot write recovery metadata: {error}"))
    })
}

pub(super) fn validate_meta(meta: &ProjectRecoveryMeta) -> Result<(), ProjectRecoveryError> {
    if meta.schema != super::PROJECT_RECOVERY_SCHEMA_VERSION {
        return Err(ProjectRecoveryError::Io(format!(
            "unsupported recovery schema {}",
            meta.schema
        )));
    }

    if !is_safe_project_key(&meta.project_id) {
        return Err(ProjectRecoveryError::InvalidProjectId);
    }

    if crate::persistence::fingerprint::parse_rfc3339_unix(&meta.snapshot_at).is_none() {
        return Err(ProjectRecoveryError::Io(
            "recovery metadata carries no valid snapshot_at timestamp".to_string(),
        ));
    }

    if meta.revision < meta.persisted_revision {
        return Err(ProjectRecoveryError::Io(
            "recovery revision precedes the persisted revision".to_string(),
        ));
    }

    Ok(())
}

pub(super) fn quarantine_project_dir(root: &Path, project_id: &str) {
    let source = root.join(project_id);
    let quarantine = root.join(format!("{project_id}.corrupt"));
    match rename_noreplace(&source, &quarantine) {
        Ok(()) => return,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return,
        Err(_) => {}
    }

    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or(0);
    let unique = root.join(format!("{project_id}.{stamp}.corrupt"));
    if let Err(error) = rename_noreplace(&source, &unique) {
        if error.kind() != std::io::ErrorKind::NotFound {
            eprintln!("[nosvg] cannot quarantine corrupted project recovery: {error}");
        }
    }
}

pub(super) fn is_quarantined_name(name: &str) -> bool {
    name.ends_with(".corrupt") || name.contains(".corrupt.")
}
