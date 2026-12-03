use serde::Deserialize;
use tauri::State;

use crate::security::error::CommandError;
use crate::security::path_guard::PathGuard;
use crate::svg_gate::{check_gate_input_size, run_compat_gate, CompatGateResult};

fn lock_error(_: std::sync::PoisonError<std::sync::MutexGuard<'_, PathGuard>>) -> CommandError {
    CommandError::service("path guard lock is poisoned")
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CompatGateRequest {
    pub svg: String,
}

#[tauri::command(rename = "svg.compat_gate")]
pub fn svg_compat_gate(
    _guard: State<'_, std::sync::Mutex<PathGuard>>,
    request: CompatGateRequest,
) -> Result<CompatGateResult, CommandError> {
    let guard = _guard.lock().map_err(lock_error)?;
    drop(guard);
    check_gate_input_size(&request.svg).map_err(CommandError::service)?;
    Ok(run_compat_gate(&request.svg))
}
