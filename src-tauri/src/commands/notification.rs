// Linux: reuse one D-Bus connection; GNOME removes a notification once its sender's connection closes (plugins-workspace#1562).

#[cfg(all(unix, not(target_os = "macos")))]
use std::collections::HashMap;
#[cfg(all(unix, not(target_os = "macos")))]
use std::sync::Mutex;

use tauri::{AppHandle, State};

use crate::security::error::CommandError;

#[cfg(all(unix, not(target_os = "macos")))]
const NOTIFICATION_ICON_PNG: &[u8] = include_bytes!("../../icons/128x128.png");

#[cfg(all(unix, not(target_os = "macos")))]
const NOTIFICATION_ICON_FILE_NAME: &str = "notification-icon.png";

#[derive(Default)]
pub struct NotificationState {
    #[cfg(all(unix, not(target_os = "macos")))]
    connection: Mutex<Option<zbus::Connection>>,
}

#[tauri::command(rename = "app.notify")]
pub async fn app_notify(
    app: AppHandle,
    state: State<'_, NotificationState>,
    title: String,
    body: String,
) -> Result<(), CommandError> {
    show_system_notification(&app, &state, title, body).await
}

#[cfg(all(unix, not(target_os = "macos")))]
impl NotificationState {
    async fn connection(&self) -> Result<zbus::Connection, CommandError> {
        if let Some(connection) = self.cached() {
            return Ok(connection);
        }

        let connection = zbus::Connection::session().await.map_err(|error| {
            CommandError::service(format!("notification bus unavailable: {error}"))
        })?;

        if let Ok(mut guard) = self.connection.lock() {
            *guard = Some(connection.clone());
        }

        Ok(connection)
    }

    fn cached(&self) -> Option<zbus::Connection> {
        self.connection.lock().ok().and_then(|guard| guard.clone())
    }

    fn invalidate(&self) {
        if let Ok(mut guard) = self.connection.lock() {
            *guard = None;
        }
    }
}

#[cfg(all(unix, not(target_os = "macos")))]
async fn show_system_notification(
    app: &AppHandle,
    state: &NotificationState,
    title: String,
    body: String,
) -> Result<(), CommandError> {
    let app_name = app
        .config()
        .product_name
        .clone()
        .unwrap_or_else(|| "NoSVG".to_string());
    let icon_path = materialize_notification_icon(app);
    let connection = state.connection().await?;

    match notify(&connection, &app_name, &title, &body, icon_path.as_deref()).await {
        Ok(()) => Ok(()),
        Err(error) => {
            state.invalidate();

            Err(error)
        }
    }
}

#[cfg(all(unix, not(target_os = "macos")))]
fn materialize_notification_icon(app: &AppHandle) -> Option<String> {
    use tauri::Manager;

    let path = app
        .path()
        .app_cache_dir()
        .ok()?
        .join(NOTIFICATION_ICON_FILE_NAME);
    std::fs::write(&path, NOTIFICATION_ICON_PNG).ok()?;

    Some(path.to_string_lossy().into_owned())
}

#[cfg(all(unix, not(target_os = "macos")))]
async fn notify(
    connection: &zbus::Connection,
    app_name: &str,
    title: &str,
    body: &str,
    icon_path: Option<&str>,
) -> Result<(), CommandError> {
    let mut hints = HashMap::<String, zbus::zvariant::Value<'_>>::new();
    if let Some(icon_path) = icon_path {
        hints.insert(
            "image-path".to_string(),
            zbus::zvariant::Value::from(icon_path),
        );
    }

    connection
        .call_method(
            Some("org.freedesktop.Notifications"),
            "/org/freedesktop/Notifications",
            Some("org.freedesktop.Notifications"),
            "Notify",
            &(
                app_name,
                0u32,
                icon_path.unwrap_or(""),
                title,
                body,
                Vec::<&str>::new(),
                hints,
                -1i32,
            ),
        )
        .await
        .map_err(|error| CommandError::service(format!("system notification failed: {error}")))?;

    Ok(())
}

#[cfg(any(windows, target_os = "macos"))]
async fn show_system_notification(
    app: &AppHandle,
    _state: &NotificationState,
    title: String,
    body: String,
) -> Result<(), CommandError> {
    use tauri_plugin_notification::NotificationExt;

    app.notification()
        .builder()
        .title(title)
        .body(body)
        .show()
        .map_err(|error| CommandError::service(format!("system notification failed: {error}")))
}
