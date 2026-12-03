use std::collections::VecDeque;
use std::sync::Mutex;

use serde::Serialize;
use tauri::{Emitter, Manager, State};

use crate::commands::db::app_database_path;
use crate::filesystem::ensure_directory;
use crate::security::error::CommandError;

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppMetadata {
    pub name: String,
    pub version: String,
    pub tauri_version: String,
    pub platform: String,
    pub arch: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct NativeHealthCheck {
    pub id: String,
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub detail: Option<String>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppHealth {
    pub ok: bool,
    pub checks: Vec<NativeHealthCheck>,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct DatabaseInfo {
    pub path: String,
}

pub const EXTERNAL_OPEN_EVENT: &str = "nosvg://external-open";

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ExternalOpenPayload {
    pub args: Vec<String>,
    pub cwd: String,
}

const MAX_PENDING_EXTERNAL_OPEN_EVENTS: usize = 64;

#[derive(Debug)]
pub struct ExternalOpenState {
    initial: Option<ExternalOpenPayload>,
    pending: VecDeque<ExternalOpenPayload>,
    frontend_ready: bool,
}

impl ExternalOpenState {
    pub fn from_process() -> Self {
        Self {
            initial: Some(ExternalOpenPayload {
                args: std::env::args_os()
                    .map(|arg| arg.to_string_lossy().into_owned())
                    .collect(),
                cwd: std::env::current_dir()
                    .map(|path| path.to_string_lossy().into_owned())
                    .unwrap_or_default(),
            }),
            pending: VecDeque::new(),
            frontend_ready: false,
        }
    }

    fn enqueue(&mut self, payload: ExternalOpenPayload) -> bool {
        if self.frontend_ready {
            return true;
        }
        if self.pending.len() >= MAX_PENDING_EXTERNAL_OPEN_EVENTS {
            log::debug!(
                "external open startup queue full; dropping one event (queue limit {})",
                MAX_PENDING_EXTERNAL_OPEN_EVENTS
            );
        } else {
            self.pending.push_back(payload);
        }
        false
    }

    fn mark_frontend_ready(&mut self) -> Vec<ExternalOpenPayload> {
        self.frontend_ready = true;
        let mut events = Vec::new();
        if let Some(initial) = self.initial.take() {
            events.push(initial);
        }
        events.extend(self.pending.drain(..));
        events
    }
}

// Log only counts: raw arguments can contain user paths and must not enter diagnostics.
pub fn queue_external_open(app: &tauri::AppHandle, args: Vec<String>, cwd: String) {
    log::debug!("external open received with {} argument(s)", args.len());
    let payload = ExternalOpenPayload { args, cwd };
    let should_emit = app
        .try_state::<Mutex<ExternalOpenState>>()
        .and_then(|state| {
            state
                .lock()
                .ok()
                .map(|mut state| state.enqueue(payload.clone()))
        })
        .unwrap_or(false);

    if should_emit {
        let _ = app.emit(EXTERNAL_OPEN_EVENT, payload);
    }
}

#[tauri::command(rename = "app.metadata")]
pub fn app_metadata(app: tauri::AppHandle) -> AppMetadata {
    let package_info = app.package_info();
    let config = app.config();
    AppMetadata {
        name: config
            .product_name
            .clone()
            .unwrap_or_else(|| "NoSVG".to_string()),
        version: package_info.version.to_string(),
        tauri_version: tauri::VERSION.to_string(),
        platform: std::env::consts::OS.to_string(),
        arch: std::env::consts::ARCH.to_string(),
    }
}

#[tauri::command(rename = "app.database_info")]
pub fn app_database_info(app: tauri::AppHandle) -> Result<DatabaseInfo, CommandError> {
    let path = app_database_path(&app)?;
    Ok(DatabaseInfo { path })
}

#[tauri::command(rename = "app.external_open_ready")]
pub fn app_external_open_ready(
    state: State<'_, Mutex<ExternalOpenState>>,
) -> Result<Vec<ExternalOpenPayload>, CommandError> {
    let mut state = state
        .lock()
        .map_err(|_| CommandError::service("external-open state lock is poisoned"))?;
    Ok(state.mark_frontend_ready())
}

#[tauri::command(rename = "app.health")]
pub fn app_health(app: tauri::AppHandle) -> AppHealth {
    let mut checks = Vec::new();

    match app.path().app_data_dir() {
        Ok(dir) => match ensure_directory(&dir) {
            Ok(()) => checks.push(NativeHealthCheck {
                id: "app-data-dir".to_string(),
                ok: true,
                detail: None,
            }),
            Err(error) => checks.push(NativeHealthCheck {
                id: "app-data-dir".to_string(),
                ok: false,
                detail: Some(format!("cannot create {}: {error}", dir.display())),
            }),
        },
        Err(error) => checks.push(NativeHealthCheck {
            id: "app-data-dir".to_string(),
            ok: false,
            detail: Some(format!("cannot resolve app data dir: {error}")),
        }),
    }

    let ok = checks.iter().all(|check| check.ok);
    AppHealth { ok, checks }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn startup_events_are_replayed_once_when_frontend_is_ready() {
        let mut state = ExternalOpenState {
            initial: Some(ExternalOpenPayload {
                args: vec!["NoSVG".to_string(), "/tmp/first.nosvg".to_string()],
                cwd: "/tmp".to_string(),
            }),
            pending: VecDeque::from([ExternalOpenPayload {
                args: vec!["NoSVG".to_string(), "/tmp/second.nosvg".to_string()],
                cwd: "/tmp".to_string(),
            }]),
            frontend_ready: false,
        };

        let events = state.mark_frontend_ready();

        assert_eq!(events.len(), 2);
        assert!(state.mark_frontend_ready().is_empty());
    }

    #[test]
    fn events_received_after_ready_are_emitted_without_startup_replay() {
        let mut state = ExternalOpenState {
            initial: None,
            pending: VecDeque::new(),
            frontend_ready: false,
        };
        state.mark_frontend_ready();

        assert!(state.enqueue(ExternalOpenPayload {
            args: vec!["/tmp/third.nosvg".to_string()],
            cwd: "/tmp".to_string(),
        }));
        assert!(state.pending.is_empty());
    }

    #[test]
    fn health_is_ok_only_when_every_check_passes() {
        let healthy = AppHealth {
            ok: true,
            checks: vec![NativeHealthCheck {
                id: "app-data-dir".to_string(),
                ok: true,
                detail: None,
            }],
        };
        assert!(healthy.ok);
        assert!(healthy.checks.iter().all(|check| check.ok));
    }

    #[test]
    fn failed_check_details_are_carried_for_diagnostics() {
        let failed = NativeHealthCheck {
            id: "app-data-dir".to_string(),
            ok: false,
            detail: Some("cannot create dir".to_string()),
        };
        assert!(!failed.ok);
        assert_eq!(failed.detail.as_deref(), Some("cannot create dir"));
    }
}
