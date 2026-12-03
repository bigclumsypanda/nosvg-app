use crate::filesystem::{atomic_write, remove_file};
use crate::security::path_guard::PathGuard;

use super::files::{
    check_serialized_size, ensure_recovery_dir, is_quarantined_name, quarantine_file,
    read_record_file, recovery_dir, recovery_path, validate_record, write_record_file,
};
use super::{RecoveryError, RecoveryRecord, RecoveryScan};

pub fn write_recovery(guard: &PathGuard, record: &RecoveryRecord) -> Result<(), RecoveryError> {
    validate_record(record)?;
    let dir = ensure_recovery_dir(guard, "recovery.write")?;
    let path = dir.join(format!("{}.json", record.document_id));
    let json = serde_json::to_string_pretty(record)
        .map_err(|error| RecoveryError::Io(format!("cannot serialize recovery record: {error}")))?;
    check_serialized_size(json.as_bytes())?;
    atomic_write(&path, json.as_bytes())
        .map_err(|error| RecoveryError::Io(format!("cannot write recovery record: {error}")))
}

pub fn delete_recovery(guard: &PathGuard, document_id: &str) -> Result<(), RecoveryError> {
    let path = recovery_path(guard, "recovery.delete", document_id)?;
    match remove_file(&path) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(RecoveryError::Io(format!(
            "cannot remove recovery record: {error}"
        ))),
    }
}

// Rewrite with `persistedRevision = revision` before deleting, so a leftover record never looks newer than persisted.
pub fn retire_recovery(guard: &PathGuard, document_id: &str) -> Result<(), RecoveryError> {
    let path = recovery_path(guard, "recovery.retire", document_id)?;

    if let Ok(Some(mut record)) = read_record_file(&path) {
        if record.persisted_revision != record.revision {
            record.persisted_revision = record.revision;
            let _ = write_record_file(&path, &record);
        }
    }

    match remove_file(&path) {
        Ok(()) => Ok(()),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(error) => Err(RecoveryError::RetireFailed(format!(
            "cannot retire recovery record: {error}"
        ))),
    }
}

pub fn list_recovery(guard: &PathGuard) -> Result<RecoveryScan, RecoveryError> {
    let dir = recovery_dir(guard, "recovery.list")?;
    let mut records = Vec::new();
    let mut diagnostics = Vec::new();

    let mut entries = match crate::filesystem::read_directory(&dir) {
        Ok(entries) => entries
            .into_iter()
            .filter(|entry| entry.kind == crate::filesystem::DirectoryEntryKind::File)
            .map(|entry| entry.name.to_string_lossy().into_owned())
            .collect::<Vec<String>>(),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            return Ok(RecoveryScan {
                records,
                diagnostics,
            })
        }
        Err(error) => {
            return Err(RecoveryError::Io(format!(
                "cannot scan recovery area: {error}"
            )))
        }
    };
    entries.sort();

    for name in entries {
        if !name.ends_with(".json") || is_quarantined_name(&name) {
            continue;
        }
        let path = dir.join(&name);
        match read_record_file(&path) {
            Ok(Some(record)) => records.push(record),
            Ok(None) => {}
            Err(error) => {
                quarantine_file(&dir, &name);
                diagnostics.push(format!("recovery record '{name}' was ignored: {error}"));
            }
        }
    }
    Ok(RecoveryScan {
        records,
        diagnostics,
    })
}
