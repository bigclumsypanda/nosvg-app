use std::{path::PathBuf, sync::Mutex};

use serde::{Deserialize, Serialize};
use tauri::State;

use super::upload::decode_base64_upload;

use crate::filesystem::{atomic_write, read_text_file, reveal_in_file_manager};
use crate::format::svg::validate_clean_svg;
use crate::format::MAX_PLAIN_SVG_BYTES;
use crate::persistence::document_store::{
    open_document, save_document, DocumentStoreError, OpenedDocument, SaveDocumentRequest,
    SavedDocument,
};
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

pub type RevealRequest = OpenRequest;

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterKnownRequest {
    pub path: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RegisterDroppedRequest {
    pub path: String,
    pub kind: String,
}

#[derive(Debug, Default, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PickSaveRequest {
    pub suggested_name: Option<String>,
    pub suggested_directory: Option<String>,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveSvgRequest {
    pub path: String,
    pub svg: String,
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SavePngRequest {
    pub path: String,
    pub payload: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedSvgDocument {
    pub path: String,
    pub size_bytes: usize,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedPngDocument {
    pub path: String,
    pub size_bytes: usize,
}

pub(crate) fn lock_error(
    _: std::sync::PoisonError<std::sync::MutexGuard<'_, PathGuard>>,
) -> CommandError {
    CommandError::service("path guard lock is poisoned")
}

fn store_lock_error(
    _: std::sync::PoisonError<std::sync::MutexGuard<'_, PathGuard>>,
) -> DocumentStoreError {
    DocumentStoreError::service("path guard lock is poisoned")
}

pub(crate) fn document_scopes() -> &'static [ScopeKind] {
    &[
        ScopeKind::UserSelectedFile,
        ScopeKind::UserSelectedDirectory,
        ScopeKind::ProjectRoot,
    ]
}

#[tauri::command(rename = "document.pick_open")]
pub async fn document_pick_open(
    guard: State<'_, Mutex<PathGuard>>,
) -> Result<Option<PickedPath>, CommandError> {
    let picked = rfd::AsyncFileDialog::new()
        .add_filter("NoSVG document", &["nosvg", "svg"])
        .add_filter("SVG image", &["svg"])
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

#[tauri::command(rename = "document.pick_open_svg")]
pub async fn document_pick_open_svg(
    guard: State<'_, Mutex<PathGuard>>,
) -> Result<Option<PickedPath>, CommandError> {
    let picked = rfd::AsyncFileDialog::new()
        .add_filter("SVG image", &["svg"])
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

pub(crate) fn ensure_extension(path: PathBuf, extension: &str) -> PathBuf {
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

pub(crate) fn ensure_suggested_name(name: String, extension: &str) -> String {
    let suffix = format!(".{}", extension.to_ascii_lowercase());
    if name.to_ascii_lowercase().ends_with(&suffix) {
        name
    } else {
        format!("{name}.{extension}")
    }
}

#[tauri::command(rename = "document.pick_save")]
pub async fn document_pick_save(
    guard: State<'_, Mutex<PathGuard>>,
    request: Option<PickSaveRequest>,
) -> Result<Option<PickedPath>, CommandError> {
    let mut dialog = rfd::AsyncFileDialog::new().add_filter("NoSVG document", &["nosvg"]);
    if let Some(request) = request {
        if let Some(name) = request.suggested_name {
            dialog = dialog.set_file_name(ensure_suggested_name(name, "nosvg"));
        }
        if let Some(directory) = request.suggested_directory {
            dialog = dialog.set_directory(directory);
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

#[tauri::command(rename = "document.pick_save_svg")]
pub async fn document_pick_save_svg(
    guard: State<'_, Mutex<PathGuard>>,
    request: Option<PickSaveRequest>,
) -> Result<Option<PickedPath>, CommandError> {
    let mut dialog = rfd::AsyncFileDialog::new().add_filter("SVG image", &["svg"]);
    if let Some(request) = request {
        if let Some(name) = request.suggested_name {
            dialog = dialog.set_file_name(ensure_suggested_name(name, "svg"));
        }
        if let Some(directory) = request.suggested_directory {
            dialog = dialog.set_directory(directory);
        }
    }

    let picked = dialog.save_file().await;
    let Some(file) = picked else {
        return Ok(None);
    };

    let resolved = {
        let mut guard = guard.lock().map_err(lock_error)?;
        guard.register_user_selected_file(ensure_extension(file.path().to_path_buf(), "svg"))?
    };
    Ok(Some(PickedPath {
        path: resolved.to_string_lossy().into_owned(),
    }))
}

#[tauri::command(rename = "document.pick_save_png")]
pub async fn document_pick_save_png(
    guard: State<'_, Mutex<PathGuard>>,
    request: Option<PickSaveRequest>,
) -> Result<Option<PickedPath>, CommandError> {
    let mut dialog = rfd::AsyncFileDialog::new().add_filter("PNG image", &["png"]);
    if let Some(request) = request {
        if let Some(name) = request.suggested_name {
            dialog = dialog.set_file_name(ensure_suggested_name(name, "png"));
        }
        if let Some(directory) = request.suggested_directory {
            dialog = dialog.set_directory(directory);
        }
    }

    let picked = dialog.save_file().await;
    let Some(file) = picked else {
        return Ok(None);
    };

    let resolved = {
        let mut guard = guard.lock().map_err(lock_error)?;
        guard.register_user_selected_file(ensure_extension(file.path().to_path_buf(), "png"))?
    };
    Ok(Some(PickedPath {
        path: resolved.to_string_lossy().into_owned(),
    }))
}

#[tauri::command(rename = "document.register_known")]
pub fn document_register_known(
    guard: State<'_, Mutex<PathGuard>>,
    request: RegisterKnownRequest,
) -> Result<PickedPath, CommandError> {
    let mut guard = guard.lock().map_err(lock_error)?;
    let resolved = guard.register_known_document(PathBuf::from(request.path))?;
    Ok(PickedPath {
        path: resolved.to_string_lossy().into_owned(),
    })
}

#[tauri::command(rename = "document.register_dropped")]
pub fn document_register_dropped(
    guard: State<'_, Mutex<PathGuard>>,
    request: RegisterDroppedRequest,
) -> Result<PickedPath, CommandError> {
    let extension = match request.kind.as_str() {
        "nosvg" | "svg" => request.kind.as_str(),
        _ => return Err(CommandError::service("unsupported dropped file kind")),
    };
    let mut guard = guard.lock().map_err(lock_error)?;
    let resolved = guard.register_dropped_file(PathBuf::from(request.path), extension)?;
    Ok(PickedPath {
        path: resolved.to_string_lossy().into_owned(),
    })
}

#[tauri::command(rename = "document.read_svg")]
pub fn document_read_svg(
    guard: State<'_, Mutex<PathGuard>>,
    request: OpenRequest,
) -> Result<String, CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    let resolved = guard.authorize(&request.path, "document.read_svg", document_scopes())?;
    let is_svg = resolved
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case("svg"));
    if !resolved.is_file() || !is_svg {
        return Err(CommandError::service(
            "SVG import requires an existing .svg file",
        ));
    }
    let (content, _size) =
        read_text_file(&resolved, Some(MAX_PLAIN_SVG_BYTES as u64)).map_err(CommandError::from)?;
    Ok(content)
}

#[tauri::command(rename = "document.reveal_in_folder")]
pub fn document_reveal_in_folder(
    guard: State<'_, Mutex<PathGuard>>,
    request: RevealRequest,
) -> Result<(), CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    let resolved = guard.authorize(
        &request.path,
        "document.reveal_in_folder",
        document_scopes(),
    )?;
    let is_nosvg = resolved
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case("nosvg"));
    if !resolved.is_file() || !is_nosvg {
        return Err(CommandError::service(
            "document to reveal must be an existing .nosvg file",
        ));
    }
    reveal_in_file_manager(&resolved).map_err(CommandError::from)
}

#[tauri::command(rename = "document.open")]
pub fn document_open(
    guard: State<'_, Mutex<PathGuard>>,
    request: OpenRequest,
) -> Result<OpenedDocument, DocumentStoreError> {
    let guard = guard.lock().map_err(store_lock_error)?;
    let resolved = guard.authorize(&request.path, "document.open", document_scopes())?;
    open_document(&resolved)
}

#[tauri::command(rename = "document.save")]
pub fn document_save(
    guard: State<'_, Mutex<PathGuard>>,
    request: SaveDocumentRequest,
) -> Result<SavedDocument, DocumentStoreError> {
    let guard = guard.lock().map_err(store_lock_error)?;
    let resolved = guard.authorize(&request.path, "document.save", document_scopes())?;
    save_document(&resolved, &request, &atomic_write)
}

#[tauri::command(rename = "document.save_svg")]
pub fn document_save_svg(
    guard: State<'_, Mutex<PathGuard>>,
    request: SaveSvgRequest,
) -> Result<SavedSvgDocument, CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    let resolved = guard.authorize(&request.path, "document.save_svg", document_scopes())?;
    let is_svg = resolved
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case("svg"));
    if !is_svg {
        return Err(CommandError::service(
            "clean SVG export requires an .svg file",
        ));
    }
    if request.svg.len() > MAX_PLAIN_SVG_BYTES {
        return Err(CommandError::service(format!(
            "plain SVG exceeds the {MAX_PLAIN_SVG_BYTES} byte size limit"
        )));
    }
    validate_clean_svg(&request.svg)
        .map_err(|error| CommandError::service(format!("clean SVG validation failed: {error}")))?;
    atomic_write(&resolved, request.svg.as_bytes())?;
    Ok(SavedSvgDocument {
        path: resolved.to_string_lossy().into_owned(),
        size_bytes: request.svg.len(),
    })
}

#[tauri::command(rename = "document.save_png")]
pub fn document_save_png(
    guard: State<'_, Mutex<PathGuard>>,
    request: SavePngRequest,
) -> Result<SavedPngDocument, CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    let resolved = guard.authorize(&request.path, "document.save_png", document_scopes())?;
    let is_png = resolved
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case("png"));
    if !is_png {
        return Err(CommandError::service("PNG export requires a .png file"));
    }
    let bytes = decode_base64_upload(&request.payload, MAX_PLAIN_SVG_BYTES * 4, "PNG")?;
    if bytes.len() < 8 || bytes[..8] != [137, 80, 78, 71, 13, 10, 26, 10] {
        return Err(CommandError::service(
            "PNG export bytes have an invalid signature",
        ));
    }
    atomic_write(&resolved, &bytes)?;
    Ok(SavedPngDocument {
        path: resolved.to_string_lossy().into_owned(),
        size_bytes: bytes.len(),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ensure_extension_appends_when_missing() {
        assert_eq!(
            ensure_extension(PathBuf::from("/docs/Untitled asset"), "nosvg"),
            PathBuf::from("/docs/Untitled asset.nosvg")
        );
    }

    #[test]
    fn ensure_extension_keeps_a_matching_extension_case_insensitively() {
        assert_eq!(
            ensure_extension(PathBuf::from("/docs/icon.NOSVG"), "nosvg"),
            PathBuf::from("/docs/icon.NOSVG")
        );
        assert_eq!(
            ensure_extension(PathBuf::from("/docs/icon.nosvg"), "nosvg"),
            PathBuf::from("/docs/icon.nosvg")
        );
    }

    #[test]
    fn ensure_suggested_name_adds_the_extension_once() {
        assert_eq!(
            ensure_suggested_name("Untitled asset".into(), "nosvg"),
            "Untitled asset.nosvg"
        );
        assert_eq!(
            ensure_suggested_name("Untitled asset.nosvg".into(), "nosvg"),
            "Untitled asset.nosvg"
        );
        assert_eq!(
            ensure_suggested_name("Icon.NOSVG".into(), "nosvg"),
            "Icon.NOSVG"
        );
    }
}
