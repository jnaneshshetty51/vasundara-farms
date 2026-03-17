use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Manager, WebviewUrl, WebviewWindowBuilder,
};

/// ── Production URL ────────────────────────────────────────────────────────
/// Update this to your deployed Vercel / Railway URL before building.
/// You can also override at build time via the RESORT_APP_URL env variable.
const APP_URL_PROD: &str = "https://resortcrm.vercel.app";

fn get_app_url() -> WebviewUrl {
    if cfg!(debug_assertions) {
        // Dev: Tauri's devUrl (http://localhost:3000) is loaded automatically
        // when the window uses the App URL scheme.
        WebviewUrl::App("".into())
    } else {
        let url = std::env::var("RESORT_APP_URL")
            .unwrap_or_else(|_| APP_URL_PROD.to_string());
        WebviewUrl::External(url.parse().expect("Invalid RESORT_APP_URL"))
    }
}

pub fn run() {
    tauri::Builder::default()
        // ── Single-instance: focus existing window if user tries to open another ──
        .plugin(tauri_plugin_single_instance::init(|app, _argv, _cwd| {
            if let Some(w) = app.get_webview_window("main") {
                let _ = w.show();
                let _ = w.unminimize();
                let _ = w.set_focus();
            }
        }))
        // ── Window state: remembers size and position between sessions ────────
        .plugin(tauri_plugin_window_state::Builder::default().build())
        // ── Shell plugin: open external URLs in the default browser ───────────
        .plugin(tauri_plugin_shell::init())
        .setup(|app| {
            // ── Create the main window ────────────────────────────────────────
            WebviewWindowBuilder::new(app, "main", get_app_url())
                .title("Resort CRM")
                .inner_size(1440.0, 900.0)
                .min_inner_size(1024.0, 700.0)
                .center()
                .resizable(true)
                .build()?;

            // ── System tray ───────────────────────────────────────────────────
            let open_item =
                MenuItem::with_id(app, "open", "Open Resort CRM", true, None::<&str>)?;
            let separator = PredefinedMenuItem::separator(app)?;
            let quit_item =
                MenuItem::with_id(app, "quit", "Quit Resort CRM", true, None::<&str>)?;

            let tray_menu = Menu::with_items(app, &[&open_item, &separator, &quit_item])?;

            TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&tray_menu)
                .tooltip("Resort CRM")
                // Right-click shows menu; left-click toggles window visibility
                .show_menu_on_left_click(false)
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "open" => {
                        if let Some(w) = app.get_webview_window("main") {
                            let _ = w.show();
                            let _ = w.unminimize();
                            let _ = w.set_focus();
                        }
                    }
                    "quit" => app.exit(0),
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    // Left-click toggles visibility
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(w) = app.get_webview_window("main") {
                            if w.is_visible().unwrap_or(false) {
                                let _ = w.hide();
                            } else {
                                let _ = w.show();
                                let _ = w.set_focus();
                            }
                        }
                    }
                })
                .build(app)?;

            Ok(())
        })
        // ── Hide to tray instead of quitting when the close button is pressed ─
        .on_window_event(|window, event| {
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                if window.label() == "main" {
                    let _ = window.hide();
                    api.prevent_close();
                }
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running Resort CRM");
}
