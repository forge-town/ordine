mod data_directory;
mod docker_pg;
mod execution;
#[cfg(target_os = "macos")]
mod macos_titlebar;
#[cfg(target_os = "macos")]
mod macos_tray;
mod process_tree;
mod protocol;
use execution::*;
use std::sync::{atomic::Ordering, Arc};
use tauri::Manager;

#[cfg(target_os = "macos")]
pub(crate) fn show_main_window(app: &tauri::AppHandle) {
    if let Some(window) = app.get_webview_window("main") {
        let _ = window.unminimize();
        let _ = window.show();
        let _ = window.set_focus();
        macos_titlebar::relayout_titlebar(&window);
    }
}

#[cfg(target_os = "macos")]
pub(crate) fn hide_main_window(window: &tauri::WebviewWindow) {
    if window.is_fullscreen().unwrap_or(false) {
        let _ = window.set_fullscreen(false);
    }
    let _ = window.hide();
}

#[tauri::command]
fn local_username() -> Option<String> {
    let key = if cfg!(windows) { "USERNAME" } else { "USER" };
    std::env::var(key)
        .ok()
        .map(|value| value.trim().to_owned())
        .filter(|value| !value.is_empty())
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    let application = tauri::Builder::default()
        .plugin(tauri_plugin_shell::init())
        .plugin(tauri_plugin_opener::init())
        .invoke_handler(tauri::generate_handler![
            local_username,
            execution_status,
            execution_credentials,
            execution_retry,
            execution_mcp_configuration,
            docker_environment_status
        ])
        .setup(|app| {
            let supervisor =
                ExecutionSupervisor::new(app.handle()).map_err(std::io::Error::other)?;
            app.manage(supervisor.clone());
            if supervisor.is_configured() {
                let _ = supervisor.start(app.handle().clone(), None);
            }
            #[cfg(target_os = "macos")]
            {
                if let Some(main_window) = app.get_webview_window("main") {
                    macos_titlebar::install_titlebar_behavior(&main_window);
                }
                macos_tray::install_tray(app.handle())?;
            }
            Ok(())
        })
        .on_window_event(|window, event| {
            #[cfg(target_os = "macos")]
            if matches!(event, tauri::WindowEvent::Resized(_)) {
                if let Some(webview_window) = window.app_handle().get_webview_window(window.label())
                {
                    macos_titlebar::relayout_titlebar(&webview_window);
                }
            }
            if let tauri::WindowEvent::CloseRequested { api, .. } = event {
                let state = window.state::<Arc<ExecutionSupervisor>>();
                if !state.exit_complete.load(Ordering::SeqCst) {
                    api.prevent_close();
                    #[cfg(target_os = "macos")]
                    {
                        if let Some(webview_window) =
                            window.app_handle().get_webview_window(window.label())
                        {
                            hide_main_window(&webview_window);
                        } else {
                            let _ = window.hide();
                        }
                    }
                    #[cfg(not(target_os = "macos"))]
                    {
                        state.inner().begin_exit(window.app_handle().clone());
                    }
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while running tauri application");
    application.run(|app, event| match event {
        #[cfg(target_os = "macos")]
        tauri::RunEvent::Reopen {
            has_visible_windows,
            ..
        } => {
            if !has_visible_windows {
                show_main_window(app);
            }
        }
        tauri::RunEvent::ExitRequested { api, .. } => {
            let state = app.state::<Arc<ExecutionSupervisor>>();
            if !state.exit_complete.load(Ordering::SeqCst) {
                api.prevent_exit();
                state.inner().begin_exit(app.clone());
            }
        }
        _ => {}
    });
}
