use serde::Deserialize;
use tauri::State;

use crate::render::{
    render_layer_surface, render_svg, LayerSurfaceRequest, LayerSurfaceResult,
    RenderCancellationState, RenderError, RenderErrorCode, RenderRequest, RenderResult,
};
use crate::security::error::CommandError;

#[tauri::command(rename = "svg.render_png")]
pub async fn svg_render_png(
    state: State<'_, RenderCancellationState>,
    request: RenderRequest,
) -> Result<RenderResult, CommandError> {
    if state.take_cancelled(request.job_id.as_deref()) {
        return Err(cancelled_error().into());
    }

    let job_id = request.job_id.clone();
    let rendered = tauri::async_runtime::spawn_blocking(move || render_svg(&request))
        .await
        .map_err(|error| CommandError::service(format!("native render worker failed: {error}")))?;

    if state.take_cancelled(job_id.as_deref()) {
        return Err(cancelled_error().into());
    }

    rendered.map_err(CommandError::from)
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CancelRenderRequest {
    pub job_id: String,
}

#[tauri::command(rename = "svg.cancel_render")]
pub fn svg_cancel_render(
    state: State<'_, RenderCancellationState>,
    request: CancelRenderRequest,
) -> Result<(), CommandError> {
    if request.job_id.trim().is_empty() {
        return Err(CommandError::service("render job id must not be empty"));
    }
    state.cancel(request.job_id);
    Ok(())
}

#[tauri::command(rename = "svg.render_layer_surface")]
pub async fn svg_render_layer_surface(
    state: State<'_, RenderCancellationState>,
    request: LayerSurfaceRequest,
) -> Result<LayerSurfaceResult, CommandError> {
    if state.take_cancelled(request.job_id.as_deref()) {
        return Err(cancelled_error().into());
    }

    let job_id = request.job_id.clone();
    let rendered = tauri::async_runtime::spawn_blocking(move || render_layer_surface(&request))
        .await
        .map_err(|error| CommandError::service(format!("native render worker failed: {error}")))?;

    if state.take_cancelled(job_id.as_deref()) {
        return Err(cancelled_error().into());
    }

    rendered.map_err(CommandError::from)
}

fn cancelled_error() -> RenderError {
    RenderError {
        code: RenderErrorCode::Cancelled,
        message: "native render job was cancelled".to_string(),
        warnings: Vec::new(),
    }
}
