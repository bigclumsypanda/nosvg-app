use objc2_app_kit::{NSWindow, NSWindowButton};
use tauri::Manager;

pub fn hide_native_traffic_lights(app: &tauri::AppHandle) {
    let Some(window) = app.get_webview_window("main") else {
        log::debug!("traffic lights: main window is not available yet");
        return;
    };

    let ns_window = match window.ns_window() {
        Ok(ptr) if !ptr.is_null() => ptr as *const NSWindow,
        _ => {
            log::debug!("traffic lights: cannot resolve the native window");
            return;
        }
    };

    let window = unsafe { &*ns_window };

    for button in [
        NSWindowButton::CloseButton,
        NSWindowButton::MiniaturizeButton,
        NSWindowButton::ZoomButton,
    ] {
        if let Some(view) = window.standardWindowButton(button) {
            view.setHidden(true);
        }
    }
}
