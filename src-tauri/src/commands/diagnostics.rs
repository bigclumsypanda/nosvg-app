use std::path::Path;
use std::sync::Mutex;

use serde::Deserialize;
use tauri::State;

use crate::commands::document::PickedPath;
use crate::filesystem::atomic_write;
use crate::security::error::CommandError;
use crate::security::path_guard::PathGuard;

const MAX_DIAGNOSTICS_BYTES: usize = 2 * 1024 * 1024;
const DEFAULT_DIAGNOSTICS_NAME: &str = "nosvg-diagnostics.json";

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct DiagnosticsExportRequest {
    pub content: String,
    pub suggested_name: Option<String>,
}

fn lock_error(_: std::sync::PoisonError<std::sync::MutexGuard<'_, PathGuard>>) -> CommandError {
    CommandError::service("path guard lock is poisoned")
}

fn safe_suggested_name(value: Option<String>) -> String {
    let candidate = value
        .as_deref()
        .map(Path::new)
        .and_then(Path::file_name)
        .and_then(|name| name.to_str())
        .filter(|name| !name.is_empty())
        .unwrap_or(DEFAULT_DIAGNOSTICS_NAME);

    if candidate.to_ascii_lowercase().ends_with(".json") {
        candidate.to_owned()
    } else {
        format!("{candidate}.json")
    }
}

#[tauri::command(rename = "diagnostics.export_bundle")]
pub async fn diagnostics_export_bundle(
    guard: State<'_, Mutex<PathGuard>>,
    request: DiagnosticsExportRequest,
) -> Result<Option<PickedPath>, CommandError> {
    if request.content.len() > MAX_DIAGNOSTICS_BYTES {
        return Err(CommandError::service(
            "diagnostics bundle exceeds the size limit",
        ));
    }

    let picked = rfd::AsyncFileDialog::new()
        .add_filter("JSON diagnostics", &["json"])
        .set_file_name(safe_suggested_name(request.suggested_name))
        .save_file()
        .await;
    let Some(file) = picked else {
        return Ok(None);
    };

    let resolved = {
        let mut guard = guard.lock().map_err(lock_error)?;
        guard.register_user_selected_file(file.path().to_path_buf())?
    };
    let is_json = resolved
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case("json"));
    if !is_json {
        return Err(CommandError::service(
            "diagnostics export requires a .json file",
        ));
    }

    atomic_write(&resolved, request.content.as_bytes())?;
    Ok(Some(PickedPath {
        path: resolved.to_string_lossy().into_owned(),
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn suggested_names_are_reduced_to_json_file_names() {
        assert_eq!(
            safe_suggested_name(Some("../bundle.txt".into())),
            "bundle.txt.json"
        );
        assert_eq!(
            safe_suggested_name(Some("report.json".into())),
            "report.json"
        );
        assert_eq!(safe_suggested_name(None), DEFAULT_DIAGNOSTICS_NAME);
    }
}
