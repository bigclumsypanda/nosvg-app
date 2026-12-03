// Updater is driven from Rust only (no `updater:*` permission) so the renderer cannot point it at another endpoint or package.

use std::sync::Mutex;
use std::time::{Duration, Instant};

use serde::Serialize;
use tauri::ipc::Channel;
use tauri::utils::config::BundleType;
use tauri::utils::platform::bundle_type;
use tauri::{AppHandle, State};
use tauri_plugin_updater::{Update, UpdaterExt};

use crate::security::error::{CommandError, ServiceError};

const CHECK_TIMEOUT: Duration = Duration::from_secs(20);

const PROGRESS_INTERVAL: Duration = Duration::from_millis(120);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub enum UpdateInstallMode {
    Automatic,
    Elevated,
    Manual,
}

#[derive(Debug, Serialize)]
#[serde(tag = "status", rename_all = "camelCase")]
pub enum UpdateCheckOutcome {
    #[serde(rename_all = "camelCase")]
    UpToDate { current_version: String },
    #[serde(rename_all = "camelCase")]
    Available {
        current_version: String,
        version: String,
        notes: Option<String>,
        published_at: Option<String>,
        install_mode: UpdateInstallMode,
    },
    #[serde(rename_all = "camelCase")]
    Unsupported { current_version: String },
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct UpdateDownloadProgress {
    pub downloaded: u64,
    pub total: Option<u64>,
}

#[derive(Default)]
struct PendingUpdate {
    update: Option<Update>,
    package: Option<Vec<u8>>,
}

#[derive(Default)]
pub struct UpdateState {
    pending: Mutex<PendingUpdate>,
}

impl UpdateState {
    fn lock(&self) -> Result<std::sync::MutexGuard<'_, PendingUpdate>, CommandError> {
        self.pending
            .lock()
            .map_err(|_| CommandError::service("update state is unavailable"))
    }
}

#[tauri::command(rename = "app.update_check")]
pub async fn app_update_check(
    app: AppHandle,
    state: State<'_, UpdateState>,
) -> Result<UpdateCheckOutcome, CommandError> {
    let current_version = app.package_info().version.to_string();
    let updater = app
        .updater_builder()
        .timeout(CHECK_TIMEOUT)
        .build()
        .map_err(|error| update_error("update.check", error))?;

    let update = match updater.check().await {
        Ok(update) => update,
        Err(tauri_plugin_updater::Error::TargetsNotFound(_)) => {
            state.lock()?.update = None;

            return Ok(UpdateCheckOutcome::Unsupported { current_version });
        }
        Err(error) => return Err(update_error("update.check", error)),
    };

    let mut pending = state.lock()?;

    let Some(update) = update else {
        *pending = PendingUpdate::default();

        return Ok(UpdateCheckOutcome::UpToDate { current_version });
    };

    let outcome = UpdateCheckOutcome::Available {
        current_version,
        version: update.version.clone(),
        notes: update.body.clone(),
        published_at: update
            .raw_json
            .get("pub_date")
            .and_then(|date| date.as_str())
            .map(str::to_owned),
        install_mode: install_mode(),
    };

    let same_release = pending
        .update
        .as_ref()
        .is_some_and(|known| known.version == update.version);

    if !same_release {
        pending.package = None;
    }

    pending.update = Some(update);

    Ok(outcome)
}

#[tauri::command(rename = "app.update_download")]
pub async fn app_update_download(
    state: State<'_, UpdateState>,
    on_progress: Channel<UpdateDownloadProgress>,
) -> Result<(), CommandError> {
    let update =
        state.lock()?.update.clone().ok_or_else(|| {
            CommandError::service("no update is pending; check for updates first")
        })?;

    let mut downloaded: u64 = 0;
    let mut last_sent: Option<Instant> = None;

    let package = update
        .download(
            |chunk, total| {
                downloaded += chunk as u64;

                let due = last_sent.is_none_or(|sent| sent.elapsed() >= PROGRESS_INTERVAL);

                if due {
                    last_sent = Some(Instant::now());
                    let _ = on_progress.send(UpdateDownloadProgress { downloaded, total });
                }
            },
            || {},
        )
        .await
        .map_err(|error| update_error("update.download", error))?;

    let size = package.len() as u64;
    let _ = on_progress.send(UpdateDownloadProgress {
        downloaded: size,
        total: Some(size),
    });

    let mut pending = state.lock()?;
    let still_pending = pending
        .update
        .as_ref()
        .is_some_and(|known| known.version == update.version);

    if !still_pending {
        return Err(CommandError::service(
            "a newer release was announced while downloading",
        ));
    }

    pending.package = Some(package);

    Ok(())
}

#[tauri::command(rename = "app.update_install")]
pub async fn app_update_install(
    app: AppHandle,
    state: State<'_, UpdateState>,
) -> Result<(), CommandError> {
    let (update, package) = {
        let mut pending = state.lock()?;
        let update = pending.update.clone();
        let package = pending.package.take();

        match (update, package) {
            (Some(update), Some(package)) => (update, package),
            _ => {
                return Err(CommandError::service(
                    "no downloaded update is ready to install",
                ))
            }
        }
    };

    let outcome = tauri::async_runtime::spawn_blocking(move || {
        let installed = update.install(&package);

        (installed, package)
    })
    .await
    .map_err(|error| CommandError::service(format!("update installer stopped: {error}")))?;

    let (installed, package) = outcome;

    if let Err(error) = installed {
        state.lock()?.package = Some(package);

        return Err(update_error("update.install", error));
    }

    app.restart()
}

fn install_mode() -> UpdateInstallMode {
    match bundle_type() {
        Some(BundleType::Deb) | Some(BundleType::Rpm) => UpdateInstallMode::Elevated,
        Some(BundleType::Nsis)
        | Some(BundleType::Msi)
        | Some(BundleType::App)
        | Some(BundleType::AppImage) => UpdateInstallMode::Automatic,
        _ => UpdateInstallMode::Manual,
    }
}

fn update_error(operation: &str, error: tauri_plugin_updater::Error) -> CommandError {
    log::warn!("{operation} failed: {error}");

    CommandError::Service(ServiceError {
        message: format!("{operation} failed: {error}"),
        operation: Some(operation.to_owned()),
        detail: Some(error.to_string()),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn check_outcomes_serialize_for_the_frontend_contract() {
        let available = serde_json::to_value(UpdateCheckOutcome::Available {
            current_version: "0.1.2".into(),
            version: "0.1.3".into(),
            notes: Some("Notes".into()),
            published_at: None,
            install_mode: UpdateInstallMode::Elevated,
        })
        .expect("outcome serializes");

        assert_eq!(
            available,
            serde_json::json!({
                "status": "available",
                "currentVersion": "0.1.2",
                "version": "0.1.3",
                "notes": "Notes",
                "publishedAt": null,
                "installMode": "elevated",
            })
        );

        let up_to_date = serde_json::to_value(UpdateCheckOutcome::UpToDate {
            current_version: "0.1.2".into(),
        })
        .expect("outcome serializes");

        assert_eq!(
            up_to_date,
            serde_json::json!({ "status": "upToDate", "currentVersion": "0.1.2" })
        );
    }
}
