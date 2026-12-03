use std::sync::Mutex;

use super::upload::decode_base64_upload;
use crate::filesystem::atomic_write;
use serde::{Deserialize, Serialize};
use tauri::State;

use super::document::{
    document_scopes, ensure_extension, ensure_suggested_name, lock_error, PickedPath,
};
use crate::format::MAX_PLAIN_SVG_BYTES;
use crate::security::error::CommandError;
use crate::security::path_guard::PathGuard;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LayeredAssetKind {
    Psd,
    Ora,
    Aseprite,
}

impl LayeredAssetKind {
    fn extension(self) -> &'static str {
        match self {
            LayeredAssetKind::Psd => "psd",
            LayeredAssetKind::Ora => "ora",
            LayeredAssetKind::Aseprite => "aseprite",
        }
    }

    fn dialog_filter(self) -> (&'static str, &'static [&'static str]) {
        match self {
            LayeredAssetKind::Psd => ("Photoshop image", &["psd"]),
            LayeredAssetKind::Ora => ("OpenRaster image", &["ora"]),
            LayeredAssetKind::Aseprite => ("Aseprite image", &["aseprite"]),
        }
    }
}

#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct PickLayeredAssetRequest {
    pub kind: LayeredAssetKind,
    pub suggested_name: Option<String>,
    pub suggested_directory: Option<String>,
}
#[derive(Debug, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SaveLayeredAssetRequest {
    pub path: String,
    pub kind: LayeredAssetKind,
    pub payload: String,
}

#[derive(Debug, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct SavedLayeredAsset {
    pub path: String,
    pub size_bytes: usize,
}

pub const MAX_LAYERED_ASSET_BYTES: usize = MAX_PLAIN_SVG_BYTES * 4;

#[tauri::command(rename = "document.pick_save_layered_asset")]
pub async fn document_pick_save_layered_asset(
    guard: State<'_, Mutex<PathGuard>>,
    request: PickLayeredAssetRequest,
) -> Result<Option<PickedPath>, CommandError> {
    let extension = request.kind.extension();
    let (label, extensions) = request.kind.dialog_filter();
    let mut dialog = rfd::AsyncFileDialog::new().add_filter(label, extensions);

    if let Some(name) = request.suggested_name {
        dialog = dialog.set_file_name(ensure_suggested_name(name, extension));
    }

    if let Some(directory) = request.suggested_directory {
        dialog = dialog.set_directory(directory);
    }

    let picked = dialog.save_file().await;
    let Some(file) = picked else {
        return Ok(None);
    };

    let resolved = {
        let mut guard = guard.lock().map_err(lock_error)?;
        guard.register_user_selected_file(ensure_extension(file.path().to_path_buf(), extension))?
    };
    Ok(Some(PickedPath {
        path: resolved.to_string_lossy().into_owned(),
    }))
}

#[tauri::command(rename = "document.save_layered_asset")]
pub fn document_save_layered_asset(
    guard: State<'_, Mutex<PathGuard>>,
    request: SaveLayeredAssetRequest,
) -> Result<SavedLayeredAsset, CommandError> {
    let guard = guard.lock().map_err(lock_error)?;
    let resolved = guard.authorize(
        &request.path,
        "document.save_layered_asset",
        document_scopes(),
    )?;
    let expected = request.kind.extension();
    let has_extension = resolved
        .extension()
        .and_then(|extension| extension.to_str())
        .is_some_and(|extension| extension.eq_ignore_ascii_case(expected));

    if !has_extension {
        return Err(CommandError::service(format!(
            "layered {} export requires a .{} file",
            expected.to_uppercase(),
            expected
        )));
    }

    let bytes = decode_base64_upload(&request.payload, MAX_LAYERED_ASSET_BYTES, "layered")?;

    validate_layered_signature(request.kind, &bytes)?;
    atomic_write(&resolved, &bytes)?;
    Ok(SavedLayeredAsset {
        path: resolved.to_string_lossy().into_owned(),
        size_bytes: bytes.len(),
    })
}

fn validate_layered_signature(kind: LayeredAssetKind, bytes: &[u8]) -> Result<(), CommandError> {
    let valid = match kind {
        LayeredAssetKind::Psd => {
            bytes.len() >= 6
                && bytes[0] == 0x38
                && bytes[1] == 0x42
                && bytes[2] == 0x50
                && bytes[3] == 0x53
                && bytes[4] == 0x00
                && bytes[5] == 0x01
        }
        LayeredAssetKind::Ora => {
            bytes.len() >= 4
                && bytes[0] == 0x50
                && bytes[1] == 0x4B
                && bytes[2] == 0x03
                && bytes[3] == 0x04
        }
        LayeredAssetKind::Aseprite => bytes.len() >= 128 && bytes[4] == 0xE0 && bytes[5] == 0xA5,
    };

    if valid {
        return Ok(());
    }

    Err(CommandError::service(match kind {
        LayeredAssetKind::Psd => "layered PSD export bytes have an invalid signature",
        LayeredAssetKind::Ora => "layered ORA export bytes have an invalid signature",
        LayeredAssetKind::Aseprite => "layered Aseprite export bytes have an invalid signature",
    }))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn layered_extensions_match_their_kind() {
        assert_eq!(LayeredAssetKind::Psd.extension(), "psd");
        assert_eq!(LayeredAssetKind::Ora.extension(), "ora");
        assert_eq!(LayeredAssetKind::Aseprite.extension(), "aseprite");
    }

    #[test]
    fn valid_signatures_pass() {
        assert!(validate_layered_signature(
            LayeredAssetKind::Psd,
            &[0x38, 0x42, 0x50, 0x53, 0x00, 0x01]
        )
        .is_ok());
        assert!(
            validate_layered_signature(LayeredAssetKind::Ora, &[0x50, 0x4B, 0x03, 0x04]).is_ok()
        );

        let mut aseprite = vec![0u8; 128];
        aseprite[4] = 0xE0;
        aseprite[5] = 0xA5;
        assert!(validate_layered_signature(LayeredAssetKind::Aseprite, &aseprite).is_ok());
    }

    #[test]
    fn invalid_signatures_are_rejected() {
        assert!(validate_layered_signature(
            LayeredAssetKind::Psd,
            &[137, 80, 78, 71, 13, 10, 26, 10]
        )
        .is_err());
        assert!(validate_layered_signature(
            LayeredAssetKind::Ora,
            &[0x38, 0x42, 0x50, 0x53, 0x00, 0x01]
        )
        .is_err());
        assert!(validate_layered_signature(LayeredAssetKind::Aseprite, &[0u8; 128]).is_err());
        assert!(validate_layered_signature(LayeredAssetKind::Aseprite, &[0xE0, 0xA5]).is_err());
    }
}
