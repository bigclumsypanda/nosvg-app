use crate::filesystem::read_directory;
use crate::security::path_guard::PathGuard;

use super::files::{
    is_quarantined_name, quarantine_project_dir, read_meta_file, recovery_root, META_NAME,
    SNAPSHOT_NAME,
};
use super::{
    ProjectRecoveryError, ProjectRetentionReport, MAX_PROJECT_RECOVERY_AGE_SECS,
    MAX_PROJECT_RECOVERY_RECORDS, MAX_PROJECT_RECOVERY_TOTAL_BYTES,
};

pub fn run_project_retention(
    guard: &PathGuard,
) -> Result<ProjectRetentionReport, ProjectRecoveryError> {
    let root = recovery_root(guard, "project_recovery.retention")?;
    let mut removed = 0_usize;

    enum Class {
        Obsolete,
        OverAge,
        Live,
    }

    struct Item {
        project_id: String,
        snapshot_unix: i64,
        size: u64,
        class: Class,
    }

    let mut items: Vec<Item> = Vec::new();
    let mut entries = match read_directory(&root) {
        Ok(entries) => entries
            .into_iter()
            .filter(|entry| entry.kind == crate::filesystem::DirectoryEntryKind::Directory)
            .map(|entry| entry.name.to_string_lossy().into_owned())
            .collect::<Vec<String>>(),
        Err(error) if error.kind() == std::io::ErrorKind::NotFound => {
            return Ok(ProjectRetentionReport {
                removed: 0,
                remaining: 0,
            })
        }
        Err(error) => {
            return Err(ProjectRecoveryError::Io(format!(
                "cannot scan recovery area: {error}"
            )))
        }
    };
    entries.sort();

    let now = crate::persistence::fingerprint::rfc3339_now();
    let now_unix = crate::persistence::fingerprint::parse_rfc3339_unix(&now).unwrap_or(0);
    let age_cutoff_unix = now_unix - MAX_PROJECT_RECOVERY_AGE_SECS;

    for project_id in &entries {
        if is_quarantined_name(project_id) {
            continue;
        }

        let dir = root.join(project_id);
        let size = dir_size(&dir);
        match read_meta_file(&dir.join(META_NAME)) {
            Ok(Some(meta)) => {
                let obsolete = meta.revision <= meta.persisted_revision;
                let snapshot_unix =
                    crate::persistence::fingerprint::parse_rfc3339_unix(&meta.snapshot_at)
                        .unwrap_or(0);
                let over_age = snapshot_unix < age_cutoff_unix;
                items.push(Item {
                    project_id: project_id.clone(),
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
            Ok(None) => {
                quarantine_project_dir(&root, project_id);
                removed += 1;
            }
            Err(_) => {
                quarantine_project_dir(&root, project_id);
                removed += 1;
            }
        }
    }

    items.sort_by(|a, b| {
        b.snapshot_unix
            .cmp(&a.snapshot_unix)
            .then_with(|| a.project_id.cmp(&b.project_id))
    });

    let mut keep: Vec<Item> = Vec::new();

    for item in items {
        let obsolete = matches!(item.class, Class::Obsolete);
        let over_age = matches!(item.class, Class::OverAge);

        if obsolete || over_age {
            let _ = std::fs::remove_dir_all(root.join(&item.project_id));
            removed += 1;
            continue;
        }

        keep.push(item);
    }

    while keep.len() > MAX_PROJECT_RECOVERY_RECORDS {
        let item = keep.pop().expect("keep is non-empty");
        let _ = std::fs::remove_dir_all(root.join(&item.project_id));
        removed += 1;
    }

    let mut total: u64 = keep.iter().map(|item| item.size).sum();

    while total > MAX_PROJECT_RECOVERY_TOTAL_BYTES {
        let Some(item) = keep.pop() else { break };
        let _ = std::fs::remove_dir_all(root.join(&item.project_id));
        total = total.saturating_sub(item.size);
        removed += 1;
    }

    let _ = SNAPSHOT_NAME;

    Ok(ProjectRetentionReport {
        removed,
        remaining: keep.len(),
    })
}

fn dir_size(dir: &std::path::Path) -> u64 {
    let mut total = 0_u64;

    for name in [super::files::SNAPSHOT_NAME, super::files::META_NAME] {
        total += std::fs::symlink_metadata(dir.join(name))
            .map(|metadata| metadata.len())
            .unwrap_or(0);
    }

    total
}
