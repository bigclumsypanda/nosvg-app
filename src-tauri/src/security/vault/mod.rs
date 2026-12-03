// The vault password lives only in the OS keyring: never hardcoded, persisted in SQLite or app files, or sent over IPC.
// Must match the plugin's `kdf::KeyDerivation::argon2` byte for byte (same crate, salt file and config).
use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use tauri::{Manager, Runtime};
use tauri_plugin_stronghold::stronghold::Stronghold;
use zeroize::Zeroizing;

use crate::filesystem::ensure_directory;
use crate::security::error::{CommandError, SecurityError};

use password::{configure_snapshot_work_factor, derive_vault_key, new_random_password};
use recovery::{archive_unreadable_vault, is_corrupt_store, vault_files_exist};

mod password;
mod recovery;

const KEY_LENGTH: usize = 32;

const PASSWORD_BYTES: usize = 32;

pub const KEYRING_SERVICE: &str = "app.nosvg.desktop";
pub const KEYRING_ACCOUNT: &str = "nosvg.stronghold.vault.key";

const PROVIDER_CREDENTIAL_NAMESPACE: &str = "providers";

// Revision records use this prefix so value records keep the plain `<profile_id>` key and stored format.
const CREDENTIAL_REVISION_KEY_PREFIX: &[u8] = b"__revision__:";

pub const STRONGHOLD_DIR_NAME: &str = "stronghold";
pub const VAULT_FILE_NAME: &str = "vault.hold";
pub const SALT_FILE_NAME: &str = "salt.bin";

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct VaultPaths {
    pub stronghold_dir: PathBuf,
    pub vault_path: PathBuf,
    pub salt_path: PathBuf,
}

pub fn resolve_vault_paths(app_data_dir: &Path) -> VaultPaths {
    let stronghold_dir = app_data_dir.join(STRONGHOLD_DIR_NAME);
    VaultPaths {
        vault_path: stronghold_dir.join(VAULT_FILE_NAME),
        salt_path: stronghold_dir.join(SALT_FILE_NAME),
        stronghold_dir,
    }
}

pub trait VaultPasswordSource: Send + Sync {
    fn get_or_create(&self) -> Result<Zeroizing<String>, CommandError>;
}

pub struct KeyringVaultPasswordSource;

impl VaultPasswordSource for KeyringVaultPasswordSource {
    fn get_or_create(&self) -> Result<Zeroizing<String>, CommandError> {
        let entry = keyring::Entry::new(KEYRING_SERVICE, KEYRING_ACCOUNT).map_err(|error| {
            CommandError::from(SecurityError::secure_store_unavailable(
                "secure.vault.unlock",
                &format!("cannot open the OS keyring entry: {error}"),
            ))
        })?;

        match entry.get_secret() {
            Ok(bytes) => {
                let password = String::from_utf8(bytes).map_err(|_| {
                    CommandError::from(SecurityError::secure_store_corrupt(
                        "secure.vault.unlock",
                        "the stored vault password is not valid text",
                    ))
                })?;
                Ok(Zeroizing::new(password))
            }
            Err(keyring::Error::NoEntry) => {
                let password = new_random_password()?;
                entry.set_secret(password.as_bytes()).map_err(|error| {
                    CommandError::from(SecurityError::secure_store_unavailable(
                        "secure.vault.unlock",
                        &format!("cannot store the vault password in the OS keyring: {error}"),
                    ))
                })?;
                Ok(password)
            }
            Err(error) => Err(CommandError::from(SecurityError::secure_store_unavailable(
                "secure.vault.unlock",
                &format!("cannot read the vault password from the OS keyring: {error}"),
            ))),
        }
    }
}

// `credential_write_lock` serializes read-compare-write across async commands; the Stronghold handle does not serialize callers.
pub struct UnlockedVault {
    stronghold: Stronghold,
    credential_write_lock: Mutex<()>,
}

impl UnlockedVault {
    pub fn unlock(paths: &VaultPaths, password: &str) -> Result<Self, CommandError> {
        let key = derive_vault_key(password, &paths.salt_path)?;
        let stronghold = Stronghold::new(&paths.vault_path, key.to_vec()).map_err(|error| {
            CommandError::from(SecurityError::secure_store_corrupt(
                "secure.vault.unlock",
                &format!(
                    "the Stronghold vault cannot be unlocked (snapshot {}): {error}",
                    if paths.vault_path.exists() {
                        "exists"
                    } else {
                        "is absent"
                    }
                ),
            ))
        })?;
        Ok(Self {
            stronghold,
            credential_write_lock: Mutex::new(()),
        })
    }

    pub fn get_provider_credential(
        &self,
        profile_id: &str,
    ) -> Result<Option<Vec<u8>>, CommandError> {
        let client = provider_client(&self.stronghold)?;
        client.store().get(profile_id.as_bytes()).map_err(|error| {
            CommandError::service(format!("secure.get_provider_credential failed: {error}"))
        })
    }

    pub fn set_provider_credential(
        &self,
        profile_id: &str,
        value: &[u8],
    ) -> Result<(), CommandError> {
        let client = provider_client(&self.stronghold)?;
        client
            .store()
            .insert(profile_id.as_bytes().to_vec(), value.to_vec(), None)
            .map_err(|error| {
                CommandError::service(format!("secure.set_provider_credential failed: {error}"))
            })?;
        self.stronghold.save().map_err(|error| {
            CommandError::service(format!(
                "secure.set_provider_credential could not persist the vault snapshot: {error}"
            ))
        })
    }

    pub fn delete_provider_credential(&self, profile_id: &str) -> Result<(), CommandError> {
        let client = provider_client(&self.stronghold)?;
        client
            .store()
            .delete(profile_id.as_bytes())
            .map_err(|error| {
                CommandError::service(format!("secure.delete_provider_credential failed: {error}"))
            })?;
        self.stronghold.save().map_err(|error| {
            CommandError::service(format!(
                "secure.delete_provider_credential could not persist the vault snapshot: {error}"
            ))
        })
    }

    pub fn read_provider_credential_record(
        &self,
        profile_id: &str,
    ) -> Result<(Option<Vec<u8>>, u64), CommandError> {
        let _guard = self
            .credential_write_lock
            .lock()
            .map_err(Self::lock_error)?;
        let value = self.get_provider_credential(profile_id)?;
        let revision = self.read_credential_revision(profile_id)?;

        Ok((value, revision))
    }

    pub fn write_provider_credential_record(
        &self,
        profile_id: &str,
        value: Option<&[u8]>,
        expected_revision: Option<u64>,
    ) -> Result<(bool, u64), CommandError> {
        let _guard = self
            .credential_write_lock
            .lock()
            .map_err(Self::lock_error)?;
        let current_revision = self.read_credential_revision(profile_id)?;

        if let Some(expected) = expected_revision {
            if expected != current_revision {
                return Ok((false, current_revision));
            }
        }

        let client = provider_client(&self.stronghold)?;
        let next_revision = current_revision + 1;
        let next_value = value.map(<[u8]>::to_vec);
        if let Some(ref bytes) = next_value {
            client
                .store()
                .insert(profile_id.as_bytes().to_vec(), bytes.clone(), None)
                .map_err(|error| {
                    CommandError::service(format!(
                        "secure.write_provider_credential_record failed: {error}"
                    ))
                })?;
        } else {
            client
                .store()
                .delete(profile_id.as_bytes())
                .map_err(|error| {
                    CommandError::service(format!(
                        "secure.write_provider_credential_record failed: {error}"
                    ))
                })?;
        }

        client
            .store()
            .insert(
                self.revision_key(profile_id),
                next_revision.to_string().into_bytes(),
                None,
            )
            .map_err(|error| {
                CommandError::service(format!(
                    "secure.write_provider_credential_record revision failed: {error}"
                ))
            })?;

        self.stronghold.save().map_err(|error| {
            CommandError::service(format!(
                "secure.write_provider_credential_record could not persist the vault snapshot: {error}"
            ))
        })?;

        Ok((true, next_revision))
    }

    fn lock_error(_: std::sync::PoisonError<std::sync::MutexGuard<'_, ()>>) -> CommandError {
        CommandError::service("secure vault credential write lock is poisoned")
    }

    fn revision_key(&self, profile_id: &str) -> Vec<u8> {
        let mut key = CREDENTIAL_REVISION_KEY_PREFIX.to_vec();
        key.extend_from_slice(profile_id.as_bytes());
        key
    }

    fn read_credential_revision(&self, profile_id: &str) -> Result<u64, CommandError> {
        let client = provider_client(&self.stronghold)?;
        let raw = client
            .store()
            .get(&self.revision_key(profile_id))
            .map_err(|error| {
                CommandError::service(format!(
                    "secure.read_provider_credential_record revision failed: {error}"
                ))
            })?;
        match raw {
            None => Ok(0),
            Some(bytes) => String::from_utf8(bytes)
                .ok()
                .and_then(|text| text.parse::<u64>().ok())
                .ok_or_else(|| {
                    CommandError::service(
                        "stored provider credential revision is not a valid number",
                    )
                }),
        }
    }
}

fn provider_client(
    stronghold: &iota_stronghold::Stronghold,
) -> Result<iota_stronghold::Client, CommandError> {
    let path = PROVIDER_CREDENTIAL_NAMESPACE.as_bytes().to_vec();
    if let Ok(client) = stronghold.load_client(path.clone()) {
        return Ok(client);
    }
    if let Ok(client) = stronghold.get_client(path.clone()) {
        return Ok(client);
    }
    match stronghold.create_client(path.clone()) {
        Ok(client) => Ok(client),
        Err(_) => stronghold.get_client(path).map_err(|error| {
            CommandError::service(format!(
                "provider credential client could not be loaded or created: {error}"
            ))
        }),
    }
}

pub struct SecureVaultState {
    vault: Mutex<Option<Arc<UnlockedVault>>>,
    password_source: Box<dyn VaultPasswordSource>,
}

impl Default for SecureVaultState {
    fn default() -> Self {
        Self {
            vault: Mutex::new(None),
            password_source: Box::new(KeyringVaultPasswordSource),
        }
    }
}

impl SecureVaultState {
    #[cfg(test)]
    pub fn with_password_source(source: Box<dyn VaultPasswordSource>) -> Self {
        Self {
            vault: Mutex::new(None),
            password_source: source,
        }
    }

    fn lock_error(
        _: std::sync::PoisonError<std::sync::MutexGuard<'_, Option<Arc<UnlockedVault>>>>,
    ) -> CommandError {
        CommandError::service("secure vault state lock is poisoned")
    }

    pub fn ensure_unlocked(&self, paths: &VaultPaths) -> Result<Arc<UnlockedVault>, CommandError> {
        // Hold the lock for the whole unlock: deriving the key or opening the snapshot twice can corrupt or hang Stronghold.
        let mut guard = self.vault.lock().map_err(Self::lock_error)?;
        if let Some(vault) = guard.as_ref() {
            return Ok(vault.clone());
        }
        configure_snapshot_work_factor();

        ensure_directory(&paths.stronghold_dir).map_err(|error| {
            CommandError::from(SecurityError::secure_store_unavailable(
                "secure.vault.unlock",
                &format!("cannot create the stronghold directory: {error}"),
            ))
        })?;
        let password = self.password_source.get_or_create()?;
        let vault = match UnlockedVault::unlock(paths, &password) {
            Ok(vault) => vault,
            Err(error) if is_corrupt_store(&error) && vault_files_exist(paths) => {
                log::warn!(
                    "[nosvg] the secure vault could not be unlocked with the current key; \
                     archiving it and creating a fresh vault (re-enter stored provider credentials)"
                );
                archive_unreadable_vault(paths)?;
                UnlockedVault::unlock(paths, &password)?
            }
            Err(error) => return Err(error),
        };
        let vault = Arc::new(vault);
        *guard = Some(vault.clone());
        Ok(vault)
    }
}

pub fn app_data_dir<R: Runtime>(app: &tauri::AppHandle<R>) -> Result<PathBuf, CommandError> {
    app.path()
        .app_data_dir()
        .map_err(|error| CommandError::service(format!("cannot resolve app data dir: {error}")))
}

#[cfg(test)]
mod tests;
