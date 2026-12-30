use tauri::{
    menu::{Menu, MenuItem, PredefinedMenuItem},
    tray::TrayIconBuilder,
    AppHandle, Manager,
};

const TRAY_ID: &str = "ordine-tray";
const MENU_SHOW_ID: &str = "tray_show";
const MENU_HIDE_ID: &str = "tray_hide";
const MENU_QUIT_ID: &str = "tray_quit";

pub fn install_tray(app: &AppHandle) -> tauri::Result<()> {
    let show_item = MenuItem::with_id(app, MENU_SHOW_ID, "打开 Ordine", true, None::<&str>)?;
    let hide_item = MenuItem::with_id(app, MENU_HIDE_ID, "隐藏窗口", true, None::<&str>)?;
    let separator = PredefinedMenuItem::separator(app)?;
    let quit_item = MenuItem::with_id(app, MENU_QUIT_ID, "退出 Ordine", true, None::<&str>)?;

    let menu = Menu::with_items(app, &[&show_item, &hide_item, &separator, &quit_item])?;

    TrayIconBuilder::with_id(TRAY_ID)
        .icon(tauri::include_image!("icons/tray-icon-template.png"))
        .icon_as_template(true)
        .tooltip("Ordine")
        .menu(&menu)
        .show_menu_on_left_click(true)
        .on_menu_event(|app, event| match event.id().as_ref() {
            MENU_SHOW_ID => {
                crate::show_main_window(app);
            }
            MENU_HIDE_ID => {
                if let Some(window) = app.get_webview_window("main") {
                    crate::hide_main_window(&window);
                }
            }
            MENU_QUIT_ID => {
                app.exit(0);
            }
            _ => {}
        })
        .build(app)?;

    Ok(())
}
