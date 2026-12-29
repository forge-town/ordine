mod data_directory;
mod docker_pg;
mod execution;
#[cfg(target_os = "macos")]
mod macos_titlebar;
mod process_tree;
mod protocol;
use execution::*;
use std::sync::{atomic::Ordering, Arc};
use tauri::Manager;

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
            if let Some(main_window) = app.get_webview_window("main") {
                macos_titlebar::install_titlebar_behavior(&main_window);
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
                    state.inner().begin_exit(window.app_handle().clone());
                }
            }
        })
        .build(tauri::generate_context!())
        .expect("error while running tauri application");
    application.run(|app, event| {
        if let tauri::RunEvent::ExitRequested { api, .. } = event {
            let state = app.state::<Arc<ExecutionSupervisor>>();
            if !state.exit_complete.load(Ordering::SeqCst) {
                api.prevent_exit();
                state.inner().begin_exit(app.clone());
            }
        }
    });
}
