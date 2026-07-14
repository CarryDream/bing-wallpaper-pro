mod bing;
mod commands;
mod config;
mod db;
mod download;
mod error;
mod image_ops;
mod models;
mod wallpaper;

use std::sync::Arc;
use std::thread;
use std::time::Duration;

use tauri::{
    menu::{Menu, MenuItem},
    tray::{MouseButton, MouseButtonState, TrayIconBuilder, TrayIconEvent},
    Emitter, Manager, WindowEvent,
};
use tauri_plugin_autostart::MacosLauncher;

use commands::AppState;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let settings = config::load_settings().unwrap_or_default();
    if let Ok(path) = config::db_path() {
        let _ = db::open_db(&path);
    }
    let state = Arc::new(AppState::new(settings));

    tauri::Builder::default()
        .plugin(tauri_plugin_opener::init())
        .plugin(tauri_plugin_dialog::init())
        .plugin(tauri_plugin_notification::init())
        .plugin(tauri_plugin_autostart::init(
            MacosLauncher::LaunchAgent,
            Some(vec!["--minimized"]),
        ))
        .manage(state.clone())
        .invoke_handler(tauri::generate_handler![
            commands::get_settings,
            commands::save_settings,
            commands::sync_bing,
            commands::list_history,
            commands::get_today,
            commands::ensure_preview,
            commands::set_wallpaper,
            commands::check_update_silent,
            commands::prefetch_thumbs,
        ])
        .setup(move |app| {
            let show_i = MenuItem::with_id(app, "show", "显示主界面", true, None::<&str>)?;
            let check_i = MenuItem::with_id(app, "check", "立即检查更新", true, None::<&str>)?;
            let quit_i = MenuItem::with_id(app, "quit", "退出", true, None::<&str>)?;
            let menu = Menu::with_items(app, &[&show_i, &check_i, &quit_i])?;

            let _tray = TrayIconBuilder::new()
                .icon(app.default_window_icon().unwrap().clone())
                .menu(&menu)
                .tooltip("Bing 壁纸 Pro")
                .on_menu_event(|app, event| match event.id.as_ref() {
                    "show" => {
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                    "check" => {
                        let state = app.state::<Arc<AppState>>();
                        let st = state.inner().clone();
                        let handle = app.clone();
                        thread::spawn(move || {
                            if let Ok(Some(result)) = commands::check_update_silent_inner(&st) {
                                let _ = handle.emit("wallpaper-updated", &result);
                            }
                        });
                    }
                    "quit" => {
                        app.exit(0);
                    }
                    _ => {}
                })
                .on_tray_icon_event(|tray, event| {
                    if let TrayIconEvent::Click {
                        button: MouseButton::Left,
                        button_state: MouseButtonState::Up,
                        ..
                    } = event
                    {
                        let app = tray.app_handle();
                        if let Some(window) = app.get_webview_window("main") {
                            let _ = window.show();
                            let _ = window.set_focus();
                        }
                    }
                })
                .build(app)?;

            let app_handle = app.handle().clone();
            let state_for_timer = state.clone();
            thread::spawn(move || loop {
                let hours = state_for_timer.settings.lock().auto_check_interval.max(1) as u64;
                thread::sleep(Duration::from_secs(hours * 3600));
                match commands::check_update_silent_inner(&state_for_timer) {
                    Ok(Some(result)) => {
                        let _ = app_handle.emit("wallpaper-updated", &result);
                    }
                    Ok(None) => {}
                    Err(e) => eprintln!("自动检查更新失败: {e}"),
                }
            });

            let handle_boot = app.handle().clone();
            let state_boot = state.clone();
            thread::spawn(move || {
                if let Ok(images) = bing::fetch_archive_max("zh-CN") {
                    if let Ok(path) = config::db_path() {
                        if let Ok(conn) = db::open_db(&path) {
                            let _ = db::upsert_bing_images(&conn, &images);
                            let save = state_boot.settings.lock().save_directory.clone();
                            let _ = db::import_local_directory(&conn, std::path::Path::new(&save));
                        }
                    }
                }
                let _ = handle_boot.emit("sync-done", ());
            });

            let args: Vec<String> = std::env::args().collect();
            if args.iter().any(|a| a == "--minimized") {
                if let Some(window) = app.get_webview_window("main") {
                    let _ = window.hide();
                }
            }

            Ok(())
        })
        .on_window_event(|window, event| {
            if let WindowEvent::CloseRequested { api, .. } = event {
                let _ = window.hide();
                api.prevent_close();
            }
        })
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
