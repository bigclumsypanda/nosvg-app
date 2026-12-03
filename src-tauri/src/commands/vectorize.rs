use std::sync::Arc;

use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine as _;
use tauri::ipc::Response;
use tauri::State;
use vtracer::CancelToken;

use crate::format::project::file_types::{is_sha256, sha256_hex};
use crate::persistence::workspace_files::{workspace_file_store, WorkspaceBlobs};
use crate::security::error::CommandError;
use crate::vectorize::analysis::VectorizeEngine;
use crate::vectorize::error::VectorizeError;
use crate::vectorize::jobs::VectorizeJobs;
use crate::vectorize::limits::MAX_INLINE_BYTES;
use crate::vectorize::types::{
    AnalyzeRequest, CancelVectorizeRequest, CompareRequest, CompareResult, MarksRequest,
    ShareOutlineRequest, SharedOutline, TraceResult, VectorizeSource,
};

#[derive(Default)]
pub struct VectorizeState {
    engine: Arc<VectorizeEngine>,
    jobs: VectorizeJobs,
}

#[tauri::command(rename = "vectorize.analyze")]
pub async fn vectorize_analyze(
    state: State<'_, VectorizeState>,
    request: AnalyzeRequest,
) -> Result<TraceResult, CommandError> {
    let (source_key, inline) = source(&request.source)?;
    let options = request.options;

    run(&state, request.request_id, move |engine, cancel| {
        let key = source_key.clone();

        engine.analyze_with(&source_key, move || load(&key, inline), options, cancel)
    })
    .await
}

#[tauri::command(rename = "vectorize.marks")]
pub async fn vectorize_marks(
    state: State<'_, VectorizeState>,
    request: MarksRequest,
) -> Result<Response, CommandError> {
    let png = run(&state, request.request_id, move |engine, cancel| {
        engine.marks(&request.handle, (request.crop, request.max_side), cancel)
    })
    .await?;

    Ok(Response::new(png))
}

#[tauri::command(rename = "vectorize.compare")]
pub async fn vectorize_compare(
    state: State<'_, VectorizeState>,
    request: CompareRequest,
) -> Result<CompareResult, CommandError> {
    let rendered = decode_base64(&request.rendered_png_base64, "rendered picture")?;
    let (handle, heatmap) = (request.handle, request.heatmap);

    run(&state, request.request_id, move |engine, cancel| {
        engine.compare(&handle, &rendered, heatmap, cancel)
    })
    .await
}

#[tauri::command(rename = "vectorize.share_outline")]
pub async fn vectorize_share_outline(
    state: State<'_, VectorizeState>,
    request: ShareOutlineRequest,
) -> Result<SharedOutline, CommandError> {
    run(&state, request.request_id, move |engine, cancel| {
        engine.share_outline(&request.handle, (&request.outline, &request.owners), cancel)
    })
    .await
}

#[tauri::command(rename = "vectorize.cancel")]
pub fn vectorize_cancel(state: State<'_, VectorizeState>, request: CancelVectorizeRequest) {
    state.jobs.cancel(&request.request_id);
}

fn source(source: &VectorizeSource) -> Result<(String, Option<Vec<u8>>), CommandError> {
    match source {
        VectorizeSource::File { sha256 } if is_sha256(sha256) => Ok((sha256.clone(), None)),
        VectorizeSource::File { .. } => {
            Err(VectorizeError::Input("not a project file hash".into()).into())
        }
        VectorizeSource::Inline { data_base64 } => {
            let bytes = decode_base64(data_base64, "picture")?;

            Ok((sha256_hex(&bytes), Some(bytes)))
        }
    }
}

async fn run<T: Send + 'static>(
    state: &VectorizeState,
    request_id: Option<String>,
    work: impl FnOnce(&VectorizeEngine, &CancelToken) -> Result<T, VectorizeError> + Send + 'static,
) -> Result<T, CommandError> {
    let cancel = state.jobs.start(request_id.as_deref());
    let engine = Arc::clone(&state.engine);
    let done = tauri::async_runtime::spawn_blocking(move || work(&engine, &cancel)).await;

    state.jobs.finish(request_id.as_deref());

    Ok(done.map_err(|error| {
        CommandError::service(format!("the vectorize worker failed: {error}"))
    })??)
}

fn decode_base64(text: &str, what: &str) -> Result<Vec<u8>, CommandError> {
    if text.len() / 4 * 3 > MAX_INLINE_BYTES {
        return Err(VectorizeError::Input(format!(
            "the {what} is larger than {} MB",
            MAX_INLINE_BYTES / (1024 * 1024)
        ))
        .into());
    }

    BASE64_STANDARD
        .decode(text.as_bytes())
        .map_err(|_| VectorizeError::Input(format!("the {what} is not base64")).into())
}

fn load(sha256: &str, inline: Option<Vec<u8>>) -> Result<Vec<u8>, VectorizeError> {
    if let Some(bytes) = inline {
        return Ok(bytes);
    }

    workspace_file_store()
        .ok_or_else(|| VectorizeError::Failed("the project file store is not ready".into()))?
        .read(sha256)
        .map_err(VectorizeError::Input)
}
