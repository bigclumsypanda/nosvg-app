use crate::filesystem::{read_directory, remove_file, DirectoryEntryKind};
use crate::security::path_guard::PathGuard;

use super::files::{is_quarantined_name, quarantine_file, read_record_file, recovery_dir};
use super::{
    RecoveryError, RetentionReport, MAX_RECOVERY_AGE_SECS, MAX_RECOVERY_RECORDS,
    MAX_RECOVERY_TOTAL_BYTES,
};

pub fn run_retention(guard: &PathGuard) -> Result<RetentionReport, RecoveryError> {
    let dir = recovery_dir(guard, "recovery.retention")?;
    let mut removed = 0_usize;

    enum Class {
        Obsolete,
        OverAge,
        Live,
    }
    struct Item {
        name: String,
        snapshot_unix: i64,
        size: u64,
        class: Class,
    }

    let mut items: Vec<Item> = Vec::new();
    let mut entries = match read_directory(&dir) {
        Ok(entries) => entries
            .into_iter()
            .filter(|entry| entry.kind == DirectoryEntryKind::File)
            .map(|entry| entry.name.to_string_lossy().into_owned())
            .collect::<Vec<String>>(),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            return Ok(RetentionReport {
                removed: 0,
                remaining: 0,
            })
        }
        Err(error) => {
            return Err(RecoveryError::Io(format!(
                "cannot scan recovery area: {error}"
            )))
        }
    };
    entries.sort();

    let now = crate::persistence::fingerprint::rfc3339_now();
    let now_unix = crate::persistence::fingerprint::parse_rfc3339_unix(&now).unwrap_or(0);
    let age_cutoff_unix = now_unix - MAX_RECOVERY_AGE_SECS;

    for name in &entries {
        if !name.ends_with(".json") || is_quarantined_name(name) {
            continue;
        }
        let path = dir.join(name);
        let size = std::fs::symlink_metadata(&path)
            .map(|metadata| metadata.len())
            .unwrap_or(0);
        match read_record_file(&path) {
            Ok(Some(record)) => {
                let obsolete = record.revision <= record.persisted_revision;
                let snapshot_unix =
                    crate::persistence::fingerprint::parse_rfc3339_unix(&record.snapshot_at)
                        .unwrap_or(0);
                let over_age = snapshot_unix < age_cutoff_unix;
                items.push(Item {
                    name: name.clone(),
                    snapshot_unix,
                    size,
                    class: if obsolete {
                        Class::Obsolete
                    } else if over_age {
                        Class::OverAge
                    } else {
                        Class::Live
                    },
                });
            }
            Ok(None) => {}
            Err(_) => {
                quarantine_file(&dir, name);
                removed += 1;
            }
        }
    }

    // Order by parsed time, not the raw string: second and fractional-second stamps do not sort lexicographically.
    items.sort_by(|a, b| {
        b.snapshot_unix
            .cmp(&a.snapshot_unix)
            .then_with(|| a.name.cmp(&b.name))
    });

    let mut keep: Vec<Item> = Vec::new();
    for item in items {
        let obsolete = matches!(item.class, Class::Obsolete);
        let over_age = matches!(item.class, Class::OverAge);
        if obsolete || over_age {
            let _ = remove_file(&dir.join(&item.name));
            removed += 1;
            continue;
        }
        keep.push(item);
    }

    while keep.len() > MAX_RECOVERY_RECORDS {
        let item = keep.pop().expect("keep is non-empty");
        let _ = remove_file(&dir.join(&item.name));
        removed += 1;
    }

    let mut total: u64 = keep.iter().map(|item| item.size).sum();
    while total > MAX_RECOVERY_TOTAL_BYTES {
        let Some(item) = keep.pop() else { break };
        let _ = remove_file(&dir.join(&item.name));
        total = total.saturating_sub(item.size);
        removed += 1;
    }

    Ok(RetentionReport {
        removed,
        remaining: keep.len(),
    })
}
