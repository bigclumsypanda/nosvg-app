use std::path::{Path, PathBuf};

use crate::filesystem::{atomic_write, rename_noreplace};
use crate::security::path_guard::{PathGuard, ScopeKind};

use super::{
    RecoveryError, RecoveryRecord, MAX_RECOVERY_RECORD_BYTES, RECOVERY_DIR, RECOVERY_SCHEMA_VERSION,
};

pub(super) fn recovery_path(
    guard: &PathGuard,
    operation: &str,
    document_id: &str,
) -> Result<PathBuf, RecoveryError> {
    if !is_safe_record_key(document_id) {
        return Err(RecoveryError::InvalidDocumentId);
    }
    let relative = format!("{RECOVERY_DIR}/{document_id}.json");
    guard
        .authorize_app_relative(&relative, operation, ScopeKind::AppData)
        .map_err(|error| RecoveryError::Io(format!("cannot resolve recovery path: {error}")))
}

pub(super) fn recovery_dir(guard: &PathGuard, operation: &str) -> Result<PathBuf, RecoveryError> {
    guard
        .authorize_app_relative(RECOVERY_DIR, operation, ScopeKind::AppData)
        .map_err(|error| RecoveryError::Io(format!("cannot resolve recovery area: {error}")))
}

pub(super) fn ensure_recovery_dir(
    guard: &PathGuard,
    operation: &str,
) -> Result<PathBuf, RecoveryError> {
    let dir = recovery_dir(guard, operation)?;
    crate::filesystem::ensure_directory(&dir)
        .map_err(|error| RecoveryError::Io(format!("cannot create recovery area: {error}")))?;
    Ok(dir)
}

fn is_safe_record_key(document_id: &str) -> bool {
    !document_id.is_empty()
        && document_id != "."
        && document_id != ".."
        && document_id.len() <= 64
        && document_id
            .chars()
            .all(|c| c.is_ascii_alphanumeric() || c == '.' || c == '_' || c == '-')
}

pub(super) fn read_record_file(path: &Path) -> Result<Option<RecoveryRecord>, RecoveryError> {
    let (bytes, _size) =
        match crate::filesystem::read_binary_file(path, Some(MAX_RECOVERY_RECORD_BYTES)) {
            Ok(read) => read,
            Err(error) if error.kind() == std::io::ErrorKind::NotFound => return Ok(None),
            Err(error) => {
                return Err(RecoveryError::Io(format!(
                    "cannot read recovery record: {error}"
                )))
            }
        };
    let record: RecoveryRecord = serde_json::from_slice(&bytes).map_err(|error| {
        RecoveryError::Io(format!("recovery record is not valid JSON: {error}"))
    })?;
    validate_record(&record)?;
    Ok(Some(record))
}

pub(super) fn write_record_file(path: &Path, record: &RecoveryRecord) -> Result<(), RecoveryError> {
    validate_record(record)?;
    let json = serde_json::to_string_pretty(record)
        .map_err(|error| RecoveryError::Io(format!("cannot serialize recovery record: {error}")))?;
    check_serialized_size(json.as_bytes())?;
    atomic_write(path, json.as_bytes())
        .map_err(|error| RecoveryError::Io(format!("cannot write recovery record: {error}")))
}

pub(super) fn validate_record(record: &RecoveryRecord) -> Result<(), RecoveryError> {
    if record.schema != RECOVERY_SCHEMA_VERSION {
        return Err(RecoveryError::Io(format!(
            "unsupported recovery schema {}",
            record.schema
        )));
    }
    if !is_safe_record_key(&record.document_id) {
        return Err(RecoveryError::InvalidDocumentId);
    }
    if record.artwork.is_empty() {
        return Err(RecoveryError::Io(
            "recovery record carries no artwork".to_string(),
        ));
    }
    if !is_manifest_envelope(&record.manifest) {
        return Err(RecoveryError::Io(
            "recovery record carries no valid manifest envelope".to_string(),
        ));
    }
    if crate::persistence::fingerprint::parse_rfc3339_unix(&record.saved_at).is_none() {
        return Err(RecoveryError::Io(
            "recovery record carries no valid saved_at timestamp".to_string(),
        ));
    }
    if crate::persistence::fingerprint::parse_rfc3339_unix(&record.snapshot_at).is_none() {
        return Err(RecoveryError::Io(
            "recovery record carries no valid snapshot_at timestamp".to_string(),
        ));
    }
    if record.revision < record.persisted_revision {
        return Err(RecoveryError::Io(
            "recovery revision precedes the persisted revision".to_string(),
        ));
    }
    Ok(())
}

fn is_manifest_envelope(manifest: &serde_json::Value) -> bool {
    let Some(format) = manifest.get("format").and_then(|value| value.as_object()) else {
        return false;
    };
    if format.get("id").and_then(|value| value.as_str()) != Some(crate::format::FORMAT_ID) {
        return false;
    }
    format
        .get("version")
        .and_then(|value| value.as_u64())
        .is_some()
}

pub(super) fn check_serialized_size(json: &[u8]) -> Result<(), RecoveryError> {
    if json.len() as u64 > MAX_RECOVERY_RECORD_BYTES {
        return Err(RecoveryError::Io(format!(
            "recovery record exceeds the {} byte single-record limit",
            MAX_RECOVERY_RECORD_BYTES
        )));
    }
    Ok(())
}

const QUARANTINE_SUFFIX: &str = ".json.corrupt.json";

pub(super) fn is_quarantined_name(name: &str) -> bool {
    name.ends_with(QUARANTINE_SUFFIX)
}

pub(super) fn quarantine_file(dir: &Path, name: &str) {
    let quarantine = dir.join(format!("{name}.corrupt.json"));
    match rename_noreplace(&dir.join(name), &quarantine) {
        Ok(()) => return,
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => return,
        Err(_) => {}
    }
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_nanos())
        .unwrap_or(0);
    let unique = dir.join(format!("{name}.{stamp}.corrupt.json"));
    if let Err(error) = rename_noreplace(&dir.join(name), &unique) {
        if error.kind() != std::io::ErrorKind::NotFound {
            eprintln!("[nosvg] cannot quarantine corrupted recovery record: {error}");
        }
    }
}
