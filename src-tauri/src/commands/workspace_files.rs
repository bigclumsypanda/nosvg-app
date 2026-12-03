use std::path::{Path, PathBuf};
use std::sync::{Arc, Mutex};

use base64::{engine::general_purpose::STANDARD as BASE64_STANDARD, Engine as _};
use serde::{Deserialize, Serialize};
use tauri::ipc::Response;
use tauri::State;

use crate::commands::project_file::PickedPath;
use crate::filesystem::{atomic_write, read_binary_file};
use crate::format::project::file_types::{picker_extensions, type_for_name};
use crate::format::project::files::MAX_WORKSPACE_FILE_BYTES;
use crate::persistence::workspace_files::{
    workspace_file_store, StoredWorkspaceFile, WorkspaceBlobs, WorkspaceFileStore,
};
use crate::security::error::CommandError;
use crate::security::path_guard::PathGuard;

fn lock_error(_: std::sync::PoisonError<std::sync::MutexGuard<'_, PathGuard>>) -> CommandError {
    CommandError::service("path guard lock is poisoned")
}

fn file_store() -> Result<Arc<WorkspaceFileStore>, CommandError> {
    workspace_file_store()
        .ok_or_else(|| CommandError::service("the project file store is not ready"))
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PickedWorkspaceFiles {
    files: Vec<StoredWorkspaceFile>,
    rejected: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ImportWorkspaceFileRequest {
    name: String,
    data_base64: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ImportDroppedRequest {
    paths: Vec<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct WorkspaceFileRequest {
    sha256: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase", deny_unknown_fields)]
pub struct ExportWorkspaceFileRequest {
    sha256: String,
    suggested_name: String,
}

// Only paths from the window's last OS drop are importable, so the webview never names a path of its own choosing.
#[derive(Debug, Default)]
pub struct DroppedPaths(Mutex<Vec<PathBuf>>);

impl DroppedPaths {
    pub fn remember(&self, paths: &[PathBuf]) {
        if let Ok(mut held) = self.0.lock() {
            *held = paths.to_vec();
        }
    }

    fn held(&self, requested: &[String]) -> Vec<PathBuf> {
        let Ok(held) = self.0.lock() else {
            return Vec::new();
        };

        held.iter()
            .filter(|path| {
                requested
                    .iter()
                    .any(|wanted| Path::new(wanted) == path.as_path())
            })
            .cloned()
            .collect()
    }
}

#[tauri::command(rename = "project_files.pick")]
pub async fn project_files_pick(
    guard: State<'_, Mutex<PathGuard>>,
) -> Result<Option<PickedWorkspaceFiles>, CommandError> {
    let picked = rfd::AsyncFileDialog::new()
        .add_filter("Pictures and documents", &picker_extensions())
        .pick_files()
        .await;

    let Some(files) = picked else {
        return Ok(None);
    };

    let paths: Vec<PathBuf> = files
        .into_iter()
        .map(|file| file.path().to_path_buf())
        .collect();

    import_all(&guard, paths).await.map(Some)
}

#[tauri::command(rename = "project_files.import_dropped")]
pub async fn project_files_import_dropped(
    guard: State<'_, Mutex<PathGuard>>,
    dropped: State<'_, DroppedPaths>,
    request: ImportDroppedRequest,
) -> Result<PickedWorkspaceFiles, CommandError> {
    let held = dropped.held(&request.paths);
    let mut result = import_all(&guard, held.clone()).await?;

    for path in request
        .paths
        .iter()
        .map(PathBuf::from)
        .filter(|path| !held.contains(path))
    {
        result.rejected.push(format!(
            "{}: drop it on the window again",
            display_name(&path)
        ));
    }

    Ok(result)
}

async fn import_all(
    guard: &Mutex<PathGuard>,
    paths: Vec<PathBuf>,
) -> Result<PickedWorkspaceFiles, CommandError> {
    let store = file_store()?;
    let mut result = PickedWorkspaceFiles {
        files: Vec::new(),
        rejected: Vec::new(),
    };
    let mut allowed = Vec::new();

    {
        let mut guard = guard.lock().map_err(lock_error)?;

        for path in paths {
            match guard.register_user_selected_file(path.clone()) {
                Ok(resolved) => allowed.push(resolved),
                Err(_) => result.rejected.push(format!(
                    "{}: not a file that can be added",
                    display_name(&path)
                )),
            }
        }
    }

    tauri::async_runtime::spawn_blocking(move || {
        for path in allowed {
            match import_path(&store, &path) {
                Ok(file) => result.files.push(file),
                Err(reason) => result.rejected.push(reason),
            }
        }

        result
    })
    .await
    .map_err(|error| CommandError::service(format!("file import worker failed: {error}")))
}

#[tauri::command(rename = "project_files.import", async)]
pub fn project_files_import(
    request: ImportWorkspaceFileRequest,
) -> Result<StoredWorkspaceFile, CommandError> {
    if request.data_base64.len() as u64 > MAX_WORKSPACE_FILE_BYTES / 3 * 4 + 4 {
        return Err(CommandError::service(format!(
            "{}: files up to {} MB can be added",
            request.name,
            MAX_WORKSPACE_FILE_BYTES / (1024 * 1024)
        )));
    }

    let bytes = BASE64_STANDARD
        .decode(request.data_base64.as_bytes())
        .map_err(|_| CommandError::service("the file data is not base64"))?;

    file_store()?
        .import(&request.name, &bytes)
        .map_err(CommandError::service)
}

#[tauri::command(rename = "project_files.read", async)]
pub fn project_files_read(request: WorkspaceFileRequest) -> Result<Response, CommandError> {
    let bytes = file_store()?
        .read(&request.sha256)
        .map_err(CommandError::service)?;

    Ok(Response::new(bytes))
}

#[tauri::command(rename = "project_files.export")]
pub async fn project_files_export(
    guard: State<'_, Mutex<PathGuard>>,
    request: ExportWorkspaceFileRequest,
) -> Result<Option<PickedPath>, CommandError> {
    let bytes = file_store()?
        .read(&request.sha256)
        .map_err(CommandError::service)?;
    let suggested = Path::new(&request.suggested_name)
        .file_name()
        .and_then(|name| name.to_str())
        .unwrap_or("file")
        .to_string();
    let picked = rfd::AsyncFileDialog::new()
        .set_file_name(suggested)
        .save_file()
        .await;

    let Some(file) = picked else {
        return Ok(None);
    };

    let resolved = {
        let mut guard = guard.lock().map_err(lock_error)?;
        guard.register_user_selected_file(file.path().to_path_buf())?
    };

    atomic_write(&resolved, &bytes)?;

    Ok(Some(PickedPath {
        path: resolved.to_string_lossy().into_owned(),
    }))
}

fn display_name(path: &Path) -> String {
    path.file_name()
        .map(|name| name.to_string_lossy().into_owned())
        .unwrap_or_else(|| path.to_string_lossy().into_owned())
}

fn import_path(store: &WorkspaceFileStore, path: &Path) -> Result<StoredWorkspaceFile, String> {
    let name = display_name(path);

    if type_for_name(&name).is_none() {
        return Err(format!("{name}: this file type is not supported"));
    }

    let (bytes, _) = read_binary_file(path, Some(MAX_WORKSPACE_FILE_BYTES)).map_err(|_| {
        format!(
            "{name}: files up to {} MB can be added",
            MAX_WORKSPACE_FILE_BYTES / (1024 * 1024)
        )
    })?;

    store.import(&name, &bytes)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn refuses_an_oversized_upload_before_decoding_it() {
        let request = ImportWorkspaceFileRequest {
            name: "huge.png".into(),
            data_base64: "A".repeat((MAX_WORKSPACE_FILE_BYTES / 3 * 4 + 8) as usize),
        };
        let error = project_files_import(request).expect_err("too large");

        assert!(format!("{error:?}").contains("MB"));
    }

    #[test]
    fn imports_only_what_the_last_drop_brought() {
        let dropped = DroppedPaths::default();

        dropped.remember(&[PathBuf::from("/home/me/brief.md")]);
        dropped.remember(&[PathBuf::from("/home/me/mood.png")]);

        let asked = [
            "/home/me/brief.md".to_string(),
            "/home/me/mood.png".to_string(),
            "/etc/passwd".to_string(),
        ];

        assert_eq!(
            dropped.held(&asked),
            vec![PathBuf::from("/home/me/mood.png")]
        );
    }
}
