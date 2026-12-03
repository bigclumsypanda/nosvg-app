mod commands;
mod filesystem;
pub mod format;
mod mcp_server;
mod persistence;
mod render;
mod security;
mod svg_gate;
#[cfg(target_os = "macos")]
mod traffic_lights;
mod vectorize;

use std::sync::{Arc, Mutex};

use tauri::{Emitter, Manager};

use commands::app::{
    app_database_info, app_external_open_ready, app_health, app_metadata, queue_external_open,
    ExternalOpenState,
};
use commands::appdata::{appdata_read_file, appdata_write_file};
use commands::chat_attachment::{chat_attachment_pick, chat_attachment_read_dropped};
use commands::db::db_transaction;
use commands::diagnostics::diagnostics_export_bundle;
use commands::document::{
    document_open, document_pick_open, document_pick_open_svg, document_pick_save,
    document_pick_save_png, document_pick_save_svg, document_read_svg, document_register_dropped,
    document_register_known, document_reveal_in_folder, document_save, document_save_png,
    document_save_svg,
};
use commands::layered_asset::{document_pick_save_layered_asset, document_save_layered_asset};
use commands::mcp_server::{
    mcp_server_respond, mcp_server_set_instructions, mcp_server_start, mcp_server_status,
    mcp_server_stop,
};
use commands::notification::{app_notify, NotificationState};
use commands::oauth::{
    oauth_await_callback, oauth_begin_callback, oauth_cancel_callback, oauth_open_external,
    OAuthLoopbackState,
};
use commands::project_file::{
    project_file_grant_assistant, project_file_open, project_file_pick_open,
    project_file_pick_save, project_file_save,
};
use commands::project_library::project_library_reserve;
use commands::project_recovery::{
    project_recovery_delete, project_recovery_list, project_recovery_open,
    project_recovery_retention, project_recovery_retire, project_recovery_write,
};
use commands::recovery::{
    recovery_delete, recovery_list, recovery_retention, recovery_retire, recovery_write,
};
use commands::render::{svg_cancel_render, svg_render_layer_surface, svg_render_png};
use commands::secure::{
    secure_delete_provider_credential, secure_get_provider_credential,
    secure_has_provider_credential, secure_read_provider_credential_record,
    secure_set_provider_credential, secure_write_provider_credential_record,
};
use commands::svg::svg_compat_gate;
use commands::update::{app_update_check, app_update_download, app_update_install, UpdateState};
use commands::vectorize::{
    vectorize_analyze, vectorize_cancel, vectorize_compare, vectorize_marks,
    vectorize_share_outline, VectorizeState,
};
use commands::workspace_files::{
    project_files_export, project_files_import, project_files_import_dropped, project_files_pick,
    project_files_read, DroppedPaths,
};
use filesystem::ensure_directory;
use mcp_server::bridge::{WebviewToolBridge, MCP_SERVER_REQUEST_EVENT};
use mcp_server::runtime::McpServerRuntime;
use persistence::workspace_files::init_workspace_file_store;
use render::RenderCancellationState;
use security::path_guard::PathGuard;
use security::vault::{resolve_vault_paths, SecureVaultState};

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let builder = tauri::Builder::default()
        // Must be the first plugin: it intercepts a second process before later plugins consume the forwarded argv.
        .plugin(tauri_plugin_single_instance::init(|app, argv, cwd| {
            focus_main_window(app);
            queue_external_open(app, argv, cwd);
        }))
        .manage(Mutex::new(ExternalOpenState::from_process()))
        .manage(RenderCancellationState::default())
        .manage(VectorizeState::default())
        .manage(OAuthLoopbackState::default())
        .plugin(tauri_plugin_http::init())
        .plugin(tauri_plugin_sql::Builder::default().build())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_clipboard_manager::init())
        .plugin(tauri_plugin_updater::Builder::new().build())
        .manage(UpdateState::default())
        .manage(DroppedPaths::default())
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::DragDrop(tauri::DragDropEvent::Drop { paths, .. }) = event {
                window.state::<DroppedPaths>().remember(paths);
            }
        });
    // Debug builds only: release builds must never open the automation bridge WebSocket.
    #[cfg(debug_assertions)]
    let builder = builder.plugin(tauri_plugin_mcp_bridge::init());
    builder
        .setup(|app| {
            render::warm_up_system_fonts();

            #[cfg(target_os = "macos")]
            traffic_lights::hide_native_traffic_lights(app.handle());

            let app_data_dir = app.path().app_data_dir().ok();
            let app_cache_dir = app.path().app_cache_dir().ok();
            for dir in [&app_data_dir, &app_cache_dir].into_iter().flatten() {
                if let Err(error) = ensure_directory(dir) {
                    eprintln!(
                        "[nosvg] cannot create app directory {}: {error}",
                        dir.display()
                    );
                }
            }
            if let Some(dir) = &app_data_dir {
                init_workspace_file_store(dir);
            }
            app.manage(persistence::project_library::ProjectLibrary::default());
            app.manage(Mutex::new(PathGuard::new(
                app_data_dir.clone(),
                app_cache_dir,
            )));

            let vault_paths = app_data_dir
                .as_deref()
                .map(resolve_vault_paths)
                .ok_or_else(|| Box::<dyn std::error::Error>::from("cannot resolve app data dir"))?;
            app.handle().plugin(
                tauri_plugin_stronghold::Builder::with_argon2(&vault_paths.salt_path).build(),
            )?;
            app.manage(SecureVaultState::default());
            app.manage(NotificationState::default());

            let emitter = app.handle().clone();
            let bridge = WebviewToolBridge::new(move |request| {
                emitter
                    .emit(MCP_SERVER_REQUEST_EVENT, request)
                    .map_err(|error| format!("cannot reach the NoSVG window: {error}"))
            });
            app.manage(McpServerRuntime::new(Arc::new(bridge)));

            let metadata = app_metadata(app.handle().clone());
            println!(
                "[nosvg] native runtime ready: {} {} ({}/{})",
                metadata.name, metadata.version, metadata.platform, metadata.arch
            );

            let watchdog = app.handle().clone();
            std::thread::spawn(move || {
                std::thread::sleep(std::time::Duration::from_secs(10));

                let Some(window) = watchdog.get_webview_window("main") else {
                    return;
                };

                if window.is_visible().unwrap_or(true) {
                    return;
                }

                let _ = window.show();
            });
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            app_metadata,
            app_health,
            chat_attachment_pick,
            chat_attachment_read_dropped,
            app_database_info,
            app_external_open_ready,
            app_notify,
            app_update_check,
            app_update_download,
            app_update_install,
            document_pick_open,
            document_pick_open_svg,
            document_pick_save,
            document_pick_save_png,
            document_pick_save_svg,
            document_register_known,
            document_register_dropped,
            document_read_svg,
            document_reveal_in_folder,
            document_open,
            document_save,
            document_save_png,
            document_save_svg,
            document_pick_save_layered_asset,
            document_save_layered_asset,
            project_file_pick_open,
            project_file_grant_assistant,
            project_file_pick_save,
            project_file_open,
            project_file_save,
            project_library_reserve,
            project_files_pick,
            project_files_import_dropped,
            project_files_import,
            project_files_read,
            vectorize_analyze,
            vectorize_marks,
            vectorize_compare,
            vectorize_share_outline,
            vectorize_cancel,
            project_files_export,
            project_recovery_write,
            project_recovery_open,
            project_recovery_list,
            project_recovery_retire,
            project_recovery_delete,
            project_recovery_retention,
            recovery_write,
            recovery_list,
            recovery_retire,
            recovery_delete,
            recovery_retention,
            svg_compat_gate,
            svg_render_png,
            svg_render_layer_surface,
            svg_cancel_render,
            appdata_read_file,
            appdata_write_file,
            db_transaction,
            diagnostics_export_bundle,
            secure_get_provider_credential,
            secure_has_provider_credential,
            secure_set_provider_credential,
            secure_delete_provider_credential,
            secure_read_provider_credential_record,
            secure_write_provider_credential_record,
            oauth_begin_callback,
            oauth_await_callback,
            oauth_cancel_callback,
            oauth_open_external,
            mcp_server_start,
            mcp_server_stop,
            mcp_server_status,
            mcp_server_respond,
            mcp_server_set_instructions
        ])
        .build(tauri::generate_context!())
        .expect("error while building tauri application")
        .run(|_app_handle, _event| {});
}

fn focus_main_window(app: &tauri::AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        log::debug!("external open received before the main window was available");
        return;
    };

    let _ = window.unminimize();
    let _ = window.show();
    let _ = window.set_focus();
}
