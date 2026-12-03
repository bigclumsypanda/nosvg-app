use std::sync::Mutex;

use serde::{Deserialize, Serialize};
use tauri::State;

use crate::persistence::project_recovery::{
    delete_project_recovery, list_project_recovery, open_project_recovery, retire_project_recovery,
    write_project_recovery, OpenedProjectRecovery, ProjectRecoveryError, ProjectRecoveryMeta,
    ProjectRecoveryScan, ProjectRetentionReport, WriteProjectRecoveryRequest,
};
use crate::security::error::CommandError;
use crate::security::path_guard::PathGuard;

fn lock_error(_: std::sync::PoisonError<std::sync::MutexGuard<'_, PathGuard>>) -> CommandError {
    CommandError::service("path guard lock is poisoned")
}

fn recovery_error(error: ProjectRecoveryError) -> CommandError {
    CommandError::service(format!("project recovery failed: {error}"))
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRecoveryIdRequest {
    pub project_id: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRecoveryRetireRequest {
    pub project_id: String,
    pub persisted_revision: u64,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ProjectRecoveryWriteResponse {
    pub meta: ProjectRecoveryMeta,
}

#[tauri::command(rename = "project_recovery.write")]
pub fn project_recovery_write(
    guard: State<'_, Mutex<PathGuard>>,
    request: WriteProjectRecoveryRequest,
) -> Result<ProjectRecoveryWriteResponse, CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    let meta = write_project_recovery(&guard, &request).map_err(recovery_error)?;
    Ok(ProjectRecoveryWriteResponse { meta })
}

#[tauri::command(rename = "project_recovery.open")]
pub fn project_recovery_open(
    guard: State<'_, Mutex<PathGuard>>,
    request: ProjectRecoveryIdRequest,
) -> Result<OpenedProjectRecovery, CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    open_project_recovery(&guard, &request.project_id).map_err(recovery_error)
}

#[tauri::command(rename = "project_recovery.list")]
pub fn project_recovery_list(
    guard: State<'_, Mutex<PathGuard>>,
) -> Result<ProjectRecoveryScan, CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    list_project_recovery(&guard).map_err(recovery_error)
}

#[tauri::command(rename = "project_recovery.retire")]
pub fn project_recovery_retire(
    guard: State<'_, Mutex<PathGuard>>,
    request: ProjectRecoveryRetireRequest,
) -> Result<(), CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    retire_project_recovery(&guard, &request.project_id, request.persisted_revision)
        .map_err(recovery_error)
}

#[tauri::command(rename = "project_recovery.delete")]
pub fn project_recovery_delete(
    guard: State<'_, Mutex<PathGuard>>,
    request: ProjectRecoveryIdRequest,
) -> Result<(), CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    delete_project_recovery(&guard, &request.project_id).map_err(recovery_error)
}

#[tauri::command(rename = "project_recovery.retention")]
pub fn project_recovery_retention(
    guard: State<'_, Mutex<PathGuard>>,
) -> Result<ProjectRetentionReport, CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    crate::persistence::project_recovery::run_project_retention(&guard).map_err(recovery_error)
}
