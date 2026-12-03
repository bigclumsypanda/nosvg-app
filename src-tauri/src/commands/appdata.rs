use std::path::Path;
use std::sync::Mutex;

use serde::Deserialize;
use tauri::State;

use crate::filesystem::{atomic_write, read_text_file};
use crate::security::error::CommandError;
use crate::security::path_guard::{PathGuard, ScopeKind};

fn lock_error(_: std::sync::PoisonError<std::sync::MutexGuard<'_, PathGuard>>) -> CommandError {
    CommandError::service("path guard lock is poisoned")
}

fn io_op_error(operation: &str, path: &Path, error: std::io::Error) -> CommandError {
    CommandError::service(format!(
        "{operation} failed for {}: {error}",
        path.display()
    ))
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppDataPath {
    pub relative_path: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AppDataWrite {
    pub relative_path: String,
    pub content: String,
}

#[derive(Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppDataReadResult {
    pub path: String,
    pub content: String,
    pub size_bytes: u64,
}

#[derive(Debug, serde::Serialize)]
#[serde(rename_all = "camelCase")]
pub struct AppDataWriteResult {
    pub path: String,
    pub size_bytes: u64,
}

#[tauri::command(rename = "appdata.read_file")]
pub fn appdata_read_file(
    guard: State<'_, Mutex<PathGuard>>,
    request: AppDataPath,
) -> Result<AppDataReadResult, CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    let resolved = guard.authorize_app_relative(
        &request.relative_path,
        "appdata.read_file",
        ScopeKind::AppData,
    )?;

    let (content, size_bytes) = read_text_file(&resolved, None)
        .map_err(|error| io_op_error("appdata.read_file", &resolved, error))?;

    Ok(AppDataReadResult {
        path: resolved.to_string_lossy().into_owned(),
        content,
        size_bytes,
    })
}

#[tauri::command(rename = "appdata.write_file")]
pub fn appdata_write_file(
    guard: State<'_, Mutex<PathGuard>>,
    request: AppDataWrite,
) -> Result<AppDataWriteResult, CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    let resolved = guard.authorize_app_relative(
        &request.relative_path,
        "appdata.write_file",
        ScopeKind::AppData,
    )?;

    let bytes = request.content.as_bytes();
    atomic_write(&resolved, bytes)
        .map_err(|error| io_op_error("appdata.write_file", &resolved, error))?;

    Ok(AppDataWriteResult {
        path: resolved.to_string_lossy().into_owned(),
        size_bytes: bytes.len() as u64,
    })
}
