// No `plugin:stronghold|*` permission is granted and no vault password crosses IPC; these commands are the whole surface.

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Runtime, State};

use crate::security::error::CommandError;
use crate::security::vault::{app_data_dir, resolve_vault_paths, SecureVaultState};

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderCredentialRequest {
    pub profile_id: String,
}

// `value` is plaintext: never log, serialize or persist it outside the vault.
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderCredentialSetRequest {
    pub profile_id: String,
    pub value: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderCredentialRecord {
    pub value: Option<String>,
    pub revision: u64,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderCredentialRecordWriteRequest {
    pub profile_id: String,
    pub value: Option<String>,
    pub expected_revision: Option<u64>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderCredentialWriteOutcome {
    pub applied: bool,
    pub revision: u64,
}

fn unlocked_vault<R: Runtime>(
    app: &AppHandle<R>,
    state: &SecureVaultState,
) -> Result<std::sync::Arc<crate::security::vault::UnlockedVault>, CommandError> {
    let paths = resolve_vault_paths(&app_data_dir(app)?);
    state.ensure_unlocked(&paths)
}

#[tauri::command(rename = "secure.get_provider_credential")]
pub async fn secure_get_provider_credential<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, SecureVaultState>,
    request: ProviderCredentialRequest,
) -> Result<Option<String>, CommandError> {
    let vault = unlocked_vault(&app, &state)?;
    match vault.get_provider_credential(&request.profile_id)? {
        None => Ok(None),
        Some(bytes) => String::from_utf8(bytes).map(Some).map_err(|error| {
            CommandError::service(format!(
                "stored provider credential is not valid UTF-8: {error}",
            ))
        }),
    }
}

// Answer from presence alone: reading via `get` would pull the secret into webview memory on every settings render.
#[tauri::command(rename = "secure.has_provider_credential")]
pub async fn secure_has_provider_credential<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, SecureVaultState>,
    request: ProviderCredentialRequest,
) -> Result<bool, CommandError> {
    let vault = unlocked_vault(&app, &state)?;
    Ok(vault
        .get_provider_credential(&request.profile_id)?
        .is_some())
}

#[tauri::command(rename = "secure.set_provider_credential")]
pub async fn secure_set_provider_credential<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, SecureVaultState>,
    request: ProviderCredentialSetRequest,
) -> Result<(), CommandError> {
    let vault = unlocked_vault(&app, &state)?;
    vault.set_provider_credential(&request.profile_id, request.value.as_bytes())
}

#[tauri::command(rename = "secure.delete_provider_credential")]
pub async fn secure_delete_provider_credential<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, SecureVaultState>,
    request: ProviderCredentialRequest,
) -> Result<(), CommandError> {
    let vault = unlocked_vault(&app, &state)?;
    vault.delete_provider_credential(&request.profile_id)
}

#[tauri::command(rename = "secure.read_provider_credential_record")]
pub async fn secure_read_provider_credential_record<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, SecureVaultState>,
    request: ProviderCredentialRequest,
) -> Result<ProviderCredentialRecord, CommandError> {
    let vault = unlocked_vault(&app, &state)?;
    let (value, revision) = vault.read_provider_credential_record(&request.profile_id)?;
    let value = match value {
        None => None,
        Some(bytes) => Some(String::from_utf8(bytes).map_err(|error| {
            CommandError::service(format!(
                "stored provider credential is not valid UTF-8: {error}",
            ))
        })?),
    };

    Ok(ProviderCredentialRecord { value, revision })
}

#[tauri::command(rename = "secure.write_provider_credential_record")]
pub async fn secure_write_provider_credential_record<R: Runtime>(
    app: AppHandle<R>,
    state: State<'_, SecureVaultState>,
    request: ProviderCredentialRecordWriteRequest,
) -> Result<ProviderCredentialWriteOutcome, CommandError> {
    let vault = unlocked_vault(&app, &state)?;
    let value = request.value.as_deref().map(str::as_bytes);
    let (applied, revision) = vault.write_provider_credential_record(
        &request.profile_id,
        value,
        request.expected_revision,
    )?;

    Ok(ProviderCredentialWriteOutcome { applied, revision })
}
