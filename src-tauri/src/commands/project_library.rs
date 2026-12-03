use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::{AppHandle, Manager, State};

use crate::persistence::project_library::{choose_library_dir, ProjectLibrary};
use crate::security::error::CommandError;
use crate::security::path_guard::PathGuard;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReserveLibraryPathRequest {
    pub name: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ReservedLibraryPath {
    pub path: String,
}

#[tauri::command(rename = "project_library.reserve")]
pub fn project_library_reserve(
    app: AppHandle,
    guard: State<'_, Mutex<PathGuard>>,
    library: State<'_, ProjectLibrary>,
    request: ReserveLibraryPathRequest,
) -> Result<ReservedLibraryPath, CommandError> {
    let documents = app.path().document_dir().ok();
    let app_data = app.path().app_data_dir().ok();
    let dir = choose_library_dir(
        documents.as_deref(),
        app_data.as_deref(),
        &crate::filesystem::ensure_directory,
    )
    .ok_or_else(|| CommandError::service("no folder for the project library can be created"))?;

    let path = library
        .reserve(&dir, &request.name)
        .map_err(|error| CommandError::service(format!("cannot name the project file: {error}")))?;
    let mut guard = guard
        .lock()
        .map_err(|_| CommandError::service("path guard lock is poisoned"))?;
    let registered = guard.register_user_selected_file(path)?;

    Ok(ReservedLibraryPath {
        path: registered.to_string_lossy().into_owned(),
    })
}
