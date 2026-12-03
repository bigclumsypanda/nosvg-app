use crate::security::error::{CommandError, SecurityErrorCode};

use super::VaultPaths;

pub(super) fn vault_files_exist(paths: &VaultPaths) -> bool {
    paths.vault_path.is_file() || paths.salt_path.is_file()
}

pub(super) fn is_corrupt_store(error: &CommandError) -> bool {
    matches!(
        error,
        CommandError::Security(security) if security.code == SecurityErrorCode::SecureStoreCorrupt
    )
}

// Rename, never delete: a correct key could still recover the old credentials manually.
pub(super) fn archive_unreadable_vault(paths: &VaultPaths) -> Result<(), CommandError> {
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|duration| duration.as_secs())
        .unwrap_or(0);
    for path in [&paths.vault_path, &paths.salt_path] {
        if !path.is_file() {
            continue;
        }
        let name = path
            .file_name()
            .and_then(|value| value.to_str())
            .unwrap_or("vault");
        let archived = path.with_file_name(format!("{name}.unreadable-{stamp}"));
        std::fs::rename(path, &archived).map_err(|error| {
            CommandError::service(format!(
                "cannot archive the unreadable secure vault '{}': {error}",
                path.display()
            ))
        })?;
    }
    Ok(())
}
