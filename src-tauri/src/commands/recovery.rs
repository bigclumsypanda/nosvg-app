use std::sync::Mutex;

use serde::Deserialize;
use tauri::State;

use crate::persistence::recovery::{
    delete_recovery, list_recovery, retire_recovery, run_retention, write_recovery, RecoveryRecord,
    RecoveryScan, RetentionReport,
};
use crate::security::error::CommandError;
use crate::security::path_guard::PathGuard;

fn lock_error(_: std::sync::PoisonError<std::sync::MutexGuard<'_, PathGuard>>) -> CommandError {
    CommandError::service("path guard lock is poisoned")
}

fn recovery_error(error: crate::persistence::recovery::RecoveryError) -> CommandError {
    CommandError::service(format!("recovery failed: {error}"))
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WriteRecoveryRequest {
    pub record: RecoveryRecord,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RecoveryIdRequest {
    pub document_id: String,
}

#[tauri::command(rename = "recovery.write")]
pub fn recovery_write(
    guard: State<'_, Mutex<PathGuard>>,
    request: WriteRecoveryRequest,
) -> Result<(), CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    write_recovery(&guard, &request.record).map_err(recovery_error)
}

#[tauri::command(rename = "recovery.list")]
pub fn recovery_list(guard: State<'_, Mutex<PathGuard>>) -> Result<RecoveryScan, CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    list_recovery(&guard).map_err(recovery_error)
}

#[tauri::command(rename = "recovery.retire")]
pub fn recovery_retire(
    guard: State<'_, Mutex<PathGuard>>,
    request: RecoveryIdRequest,
) -> Result<(), CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    retire_recovery(&guard, &request.document_id).map_err(recovery_error)
}

#[tauri::command(rename = "recovery.delete")]
pub fn recovery_delete(
    guard: State<'_, Mutex<PathGuard>>,
    request: RecoveryIdRequest,
) -> Result<(), CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    delete_recovery(&guard, &request.document_id).map_err(recovery_error)
}

#[tauri::command(rename = "recovery.retention")]
pub fn recovery_retention(
    guard: State<'_, Mutex<PathGuard>>,
) -> Result<RetentionReport, CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    run_retention(&guard).map_err(recovery_error)
}
