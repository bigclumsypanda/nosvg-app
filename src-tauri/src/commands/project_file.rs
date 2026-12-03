use std::path::PathBuf;
use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::filesystem::atomic_write;
use crate::persistence::document_store::DocumentStoreError;
use crate::persistence::project_store::{
    open_project_file, save_project_file, OpenedProject, SaveProjectRequest, SavedProject,
};
use crate::persistence::workspace_files::{workspace_file_store, WorkspaceFileStore};
use crate::security::error::CommandError;
use crate::security::path_guard::{PathGuard, ScopeKind};

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PickedPath {
    pub path: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpenRequest {
    pub path: String,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PickSaveRequest {
    pub suggested_name: Option<String>,
}

fn lock_error(_: std::sync::PoisonError<std::sync::MutexGuard<'_, PathGuard>>) -> CommandError {
    CommandError::service("path guard lock is poisoned")
}

fn store_lock_error(
    _: std::sync::PoisonError<std::sync::MutexGuard<'_, PathGuard>>,
) -> DocumentStoreError {
    DocumentStoreError::service("path guard lock is poisoned")
}

fn file_store() -> Result<std::sync::Arc<WorkspaceFileStore>, DocumentStoreError> {
    workspace_file_store()
        .ok_or_else(|| DocumentStoreError::service("the project file store is not ready"))
}

fn project_file_scopes() -> &'static [ScopeKind] {
    &[
        ScopeKind::UserSelectedFile,
        ScopeKind::UserSelectedDirectory,
    ]
}

#[tauri::command(rename = "project_file.pick_open")]
pub async fn project_file_pick_open(
    guard: State<'_, Mutex<PathGuard>>,
) -> Result<Option<PickedPath>, CommandError> {
    let picked = rfd::AsyncFileDialog::new()
        .add_filter("NoSVG project", &["nosvg"])
        .pick_file()
        .await;

    let Some(file) = picked else {
        return Ok(None);
    };

    let resolved = {
        let mut guard = guard.lock().map_err(lock_error)?;
        guard.register_user_selected_file(file.path().to_path_buf())?
    };
    Ok(Some(PickedPath {
        path: resolved.to_string_lossy().into_owned(),
    }))
}

// Native save dialogs do not reliably append the filter's extension; without it the file is an unopenable extension-less ZIP.
fn ensure_extension(path: PathBuf, extension: &str) -> PathBuf {
    let already_has_extension = path
        .extension()
        .and_then(|value| value.to_str())
        .is_some_and(|value| value.eq_ignore_ascii_case(extension));
    if already_has_extension {
        return path;
    }
    let mut file_name = path
        .file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_default();
    file_name.push('.');
    file_name.push_str(extension);
    path.with_file_name(file_name)
}

fn ensure_suggested_name(name: String, extension: &str) -> String {
    let suffix = format!(".{}", extension.to_ascii_lowercase());
    if name.to_ascii_lowercase().ends_with(&suffix) {
        name
    } else {
        format!("{name}.{extension}")
    }
}

#[tauri::command(rename = "project_file.pick_save")]
pub async fn project_file_pick_save(
    guard: State<'_, Mutex<PathGuard>>,
    request: Option<PickSaveRequest>,
) -> Result<Option<PickedPath>, CommandError> {
    let mut dialog = rfd::AsyncFileDialog::new().add_filter("NoSVG project", &["nosvg"]);
    if let Some(request) = request {
        if let Some(name) = request.suggested_name {
            dialog = dialog.set_file_name(ensure_suggested_name(name, "nosvg"));
        }
    }

    let picked = dialog.save_file().await;
    let Some(file) = picked else {
        return Ok(None);
    };

    let resolved = {
        let mut guard = guard.lock().map_err(lock_error)?;
        guard.register_user_selected_file(ensure_extension(file.path().to_path_buf(), "nosvg"))?
    };
    Ok(Some(PickedPath {
        path: resolved.to_string_lossy().into_owned(),
    }))
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssistantProjectRequest {
    pub path: String,
    pub purpose: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AssistantProjectPath {
    pub path: String,
    pub exists: bool,
}

// An MCP client acts with the user's rights: admit only this one `.nosvg` file, never its folder; absolute, no NUL or `..`.
#[tauri::command(rename = "project_file.grant_assistant")]
pub fn project_file_grant_assistant(
    guard: State<'_, Mutex<PathGuard>>,
    request: AssistantProjectRequest,
) -> Result<AssistantProjectPath, CommandError> {
    let opening = match request.purpose.as_str() {
        "open" => true,
        "save" => false,
        other => {
            return Err(CommandError::service(format!(
                "unknown purpose `{other}`; use open or save"
            )))
        }
    };
    let named = PathBuf::from(&request.path);

    if request.path.as_bytes().contains(&0)
        || !named.is_absolute()
        || named
            .components()
            .any(|part| part == std::path::Component::ParentDir)
    {
        return Err(CommandError::service(format!(
            "`{}` is not an absolute path",
            request.path
        )));
    }

    let mut guard = guard.lock().map_err(lock_error)?;

    if opening {
        let registered = guard.register_known_document(named).map_err(|_| {
            CommandError::service(format!("no NoSVG project file at {}", request.path))
        })?;

        return Ok(AssistantProjectPath {
            path: registered.to_string_lossy().into_owned(),
            exists: true,
        });
    }

    let named = ensure_extension(named, "nosvg");

    if let Some(parent) = named.parent() {
        crate::filesystem::ensure_directory(parent).map_err(|error| {
            CommandError::service(format!("cannot create {}: {error}", parent.display()))
        })?;
    }

    let registered = guard.register_user_selected_file(named)?;
    let exists = registered.is_file();

    Ok(AssistantProjectPath {
        path: registered.to_string_lossy().into_owned(),
        exists,
    })
}

#[tauri::command(rename = "project_file.open")]
pub async fn project_file_open(
    guard: State<'_, Mutex<PathGuard>>,
    request: OpenRequest,
) -> Result<OpenedProject, DocumentStoreError> {
    let resolved = {
        let guard = guard.lock().map_err(store_lock_error)?;
        guard.authorize(&request.path, "project_file.open", project_file_scopes())?
    };

    let store = file_store()?;

    tauri::async_runtime::spawn_blocking(move || open_project_file(&resolved, store.as_ref()))
        .await
        .map_err(|error| {
            DocumentStoreError::service(format!("project open worker failed: {error}"))
        })?
}

#[tauri::command(rename = "project_file.save")]
pub fn project_file_save(
    guard: State<'_, Mutex<PathGuard>>,
    request: SaveProjectRequest,
) -> Result<SavedProject, DocumentStoreError> {
    let guard = guard.lock().map_err(store_lock_error)?;
    let resolved = guard.authorize(&request.path, "project_file.save", project_file_scopes())?;
    // Read a Save As source only for library files; never read a path the guard does not vouch for.
    let source = request.source_path.as_deref().and_then(|path| {
        guard
            .authorize(path, "project_file.save", project_file_scopes())
            .ok()
    });

    save_project_file(
        &resolved,
        &request,
        &atomic_write,
        file_store()?.as_ref(),
        source.as_deref(),
    )
}
