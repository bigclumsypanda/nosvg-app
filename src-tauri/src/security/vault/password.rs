use std::path::Path;

use argon2::Config;
use zeroize::Zeroizing;

use crate::filesystem::atomic_write;
use crate::security::error::{CommandError, SecurityError};

use super::{KEY_LENGTH, PASSWORD_BYTES};

// Stronghold's default scrypt work factor took ~25 s per save/load; the setting is process-global, so apply once before any open.
static SNAPSHOT_WORK_FACTOR: std::sync::Once = std::sync::Once::new();

pub(super) fn configure_snapshot_work_factor() {
    SNAPSHOT_WORK_FACTOR.call_once(|| {
        if let Err(error) = engine::snapshot::try_set_encrypt_work_factor(0) {
            log::warn!("[nosvg] could not lower the vault snapshot work factor: {error}");
        }
    });
}

pub(super) fn new_random_password() -> Result<Zeroizing<String>, CommandError> {
    let mut random = [0_u8; PASSWORD_BYTES];
    getrandom::fill(&mut random).map_err(|error| {
        CommandError::from(SecurityError::secure_store_unavailable(
            "secure.vault.unlock",
            &format!("operating-system randomness unavailable: {error}"),
        ))
    })?;
    const HEX: &[u8; 16] = b"0123456789abcdef";
    let mut password = String::with_capacity(PASSWORD_BYTES * 2);
    for byte in random {
        password.push(HEX[(byte >> 4) as usize] as char);
        password.push(HEX[(byte & 0x0f) as usize] as char);
    }
    Ok(Zeroizing::new(password))
}

fn read_or_create_salt(salt_path: &Path) -> Result<[u8; KEY_LENGTH], CommandError> {
    if salt_path.is_file() {
        let bytes = std::fs::read(salt_path).map_err(|error| {
            CommandError::from(SecurityError::secure_store_corrupt(
                "secure.vault.derive_key",
                &format!("cannot read the Argon2 salt file: {error}"),
            ))
        })?;
        let salt: [u8; KEY_LENGTH] = bytes.try_into().map_err(|_| {
            CommandError::from(SecurityError::secure_store_corrupt(
                "secure.vault.derive_key",
                "the Argon2 salt file has an unexpected length",
            ))
        })?;
        return Ok(salt);
    }

    let mut salt = [0_u8; KEY_LENGTH];
    getrandom::fill(&mut salt).map_err(|error| {
        CommandError::from(SecurityError::secure_store_unavailable(
            "secure.vault.derive_key",
            &format!("operating-system randomness unavailable: {error}"),
        ))
    })?;
    atomic_write(salt_path, &salt).map_err(|error| {
        CommandError::from(SecurityError::secure_store_unavailable(
            "secure.vault.derive_key",
            &format!("cannot persist the Argon2 salt file: {error}"),
        ))
    })?;
    Ok(salt)
}

pub(super) fn derive_vault_key(
    password: &str,
    salt_path: &Path,
) -> Result<Zeroizing<Vec<u8>>, CommandError> {
    let salt = read_or_create_salt(salt_path)?;
    let key =
        argon2::hash_raw(password.as_bytes(), &salt, &Config::default()).map_err(|error| {
            CommandError::from(SecurityError::secure_store_unavailable(
                "secure.vault.derive_key",
                &format!("argon2 key derivation failed: {error}"),
            ))
        })?;
    Ok(Zeroizing::new(key))
}
