#![cfg(target_os = "macos")]

use std::ptr;

use objc2::rc::Retained;
use objc2::{define_class, msg_send, AnyThread, MainThreadOnly};
use objc2_app_kit::{
    NSAnimationContext, NSAutoresizingMaskOptions, NSEvent, NSTrackingArea, NSTrackingAreaOptions,
    NSView, NSWindow, NSWindowButton, NSWindowStyleMask,
};
use objc2_foundation::{MainThreadMarker, NSPoint, NSRect, NSSize};
use tauri::WebviewWindow;

const TITLEBAR_HEIGHT: f64 = 38.0;
const TRAFFIC_LIGHT_LEFT_OFFSET: f64 = 14.0;
const TRAFFIC_LIGHT_SPACING: f64 = 20.0;
const HOVER_ZONE_WIDTH: f64 = 88.0;

define_class!(
    #[unsafe(super(NSView))]
    #[thread_kind = MainThreadOnly]
    #[name = "OrdineTrafficLightHoverView"]
    struct TrafficLightHoverView;

    impl TrafficLightHoverView {
        #[unsafe(method(hitTest:))]
        fn hit_test(&self, _point: NSPoint) -> *mut NSView {
            ptr::null_mut()
        }

        #[unsafe(method(updateTrackingAreas))]
        fn update_tracking_areas(&self) {
            unsafe {
                let areas = self.trackingAreas();
                for area in areas {
                    self.removeTrackingArea(&area);
                }

                let options = NSTrackingAreaOptions::MouseEnteredAndExited
                    | NSTrackingAreaOptions::ActiveAlways
                    | NSTrackingAreaOptions::InVisibleRect;
                let area = NSTrackingArea::initWithRect_options_owner_userInfo(
                    NSTrackingArea::alloc(),
                    self.bounds(),
                    options,
                    Some(self),
                    None,
                );
                self.addTrackingArea(&area);
            }
        }

        #[unsafe(method(mouseEntered:))]
        fn mouse_entered(&self, _event: &NSEvent) {
            if let Some(window) = self.window() {
                set_traffic_lights_alpha(&window, 1.0, true);
            }
        }

        #[unsafe(method(mouseExited:))]
        fn mouse_exited(&self, _event: &NSEvent) {
            if let Some(window) = self.window() {
                if !is_window_fullscreen(&window) {
                    set_traffic_lights_alpha(&window, 0.0, true);
                }
            }
        }
    }
);

impl TrafficLightHoverView {
    fn new(mtm: MainThreadMarker, frame: NSRect) -> Retained<Self> {
        let this = mtm.alloc::<Self>();
        unsafe { msg_send![this, initWithFrame: frame] }
    }
}

fn is_window_fullscreen(window: &NSWindow) -> bool {
    window
        .styleMask()
        .contains(NSWindowStyleMask::FullScreen)
}

fn traffic_light_buttons(window: &NSWindow) -> [Option<Retained<objc2_app_kit::NSButton>>; 3] {
    [
        window.standardWindowButton(NSWindowButton::CloseButton),
        window.standardWindowButton(NSWindowButton::MiniaturizeButton),
        window.standardWindowButton(NSWindowButton::ZoomButton),
    ]
}

fn set_traffic_lights_alpha(window: &NSWindow, alpha: f64, animated: bool) {
    let buttons = traffic_light_buttons(window);
    if animated {
        NSAnimationContext::beginGrouping();
        let ctx = NSAnimationContext::currentContext();
        ctx.setDuration(if alpha > 0.5 { 0.14 } else { 0.18 });
        for button in buttons.into_iter().flatten() {
            unsafe {
                let animator: Retained<NSView> = msg_send![&*button, animator];
                animator.setAlphaValue(alpha);
            }
        }
        NSAnimationContext::endGrouping();
    } else {
        for button in buttons.into_iter().flatten() {
            button.setAlphaValue(alpha);
        }
    }
}

fn sync_fullscreen_attribute(win: &WebviewWindow, is_fullscreen: bool) {
    let script = if is_fullscreen {
        "document.documentElement.dataset.fullscreen = 'true';"
    } else {
        "delete document.documentElement.dataset.fullscreen;"
    };
    let _ = win.eval(script);
}

fn apply_traffic_light_geometry(win: &WebviewWindow, window: &NSWindow) {
    let is_fullscreen = is_window_fullscreen(window);
    sync_fullscreen_attribute(win, is_fullscreen);

    if is_fullscreen {
        set_traffic_lights_alpha(window, 1.0, false);
        return;
    }

    let Some(close_btn) = window.standardWindowButton(NSWindowButton::CloseButton) else {
        return;
    };
    let Some(titlebar_view) = (unsafe { close_btn.superview() }) else {
        return;
    };

    if let Some(titlebar_container) = unsafe { titlebar_view.superview() } {
        let window_frame = window.frame();
        let mut container_frame = titlebar_container.frame();
        container_frame.size.height = TITLEBAR_HEIGHT;
        container_frame.origin.y = window_frame.size.height - TITLEBAR_HEIGHT;
        titlebar_container.setFrame(container_frame);

        let mut bar_frame = titlebar_view.frame();
        bar_frame.size.height = TITLEBAR_HEIGHT;
        bar_frame.origin.y = 0.0;
        titlebar_view.setFrame(bar_frame);
    }

    let bar_height = titlebar_view.frame().size.height;
    let is_flipped = titlebar_view.isFlipped();

    for (index, button) in traffic_light_buttons(window).into_iter().enumerate() {
        let Some(button) = button else {
            continue;
        };
        let mut frame = button.frame();
        frame.origin.x = TRAFFIC_LIGHT_LEFT_OFFSET + (index as f64) * TRAFFIC_LIGHT_SPACING;
        frame.origin.y = if is_flipped {
            (TITLEBAR_HEIGHT - frame.size.height) / 2.0
        } else {
            bar_height - (TITLEBAR_HEIGHT + frame.size.height) / 2.0
        };
        button.setFrame(frame);
    }
}

pub fn install_titlebar_behavior(window: &WebviewWindow) {
    let win = window.clone();
    let _ = window.run_on_main_thread(move || {
        let Some(mtm) = MainThreadMarker::new() else {
            return;
        };
        let Ok(raw_ns_window) = win.ns_window() else {
            return;
        };
        let ns_window: &NSWindow = unsafe { &*(raw_ns_window as *const NSWindow) };

        apply_traffic_light_geometry(&win, ns_window);
        if !is_window_fullscreen(ns_window) {
            set_traffic_lights_alpha(ns_window, 0.0, false);
        }

        if let Some(content_view) = ns_window.contentView() {
            if let Some(theme_frame) = unsafe { content_view.superview() } {
                let bounds = theme_frame.bounds();
                let hover_frame = NSRect::new(
                    NSPoint::new(0.0, (bounds.size.height - TITLEBAR_HEIGHT).max(0.0)),
                    NSSize::new(HOVER_ZONE_WIDTH, TITLEBAR_HEIGHT),
                );
                let hover_view = TrafficLightHoverView::new(mtm, hover_frame);
                hover_view.setAutoresizingMask(
                    NSAutoresizingMaskOptions::ViewMaxXMargin
                        | NSAutoresizingMaskOptions::ViewMinYMargin,
                );
                theme_frame.addSubview(&hover_view);
                hover_view.updateTrackingAreas();
            }
        }
    });
}

pub fn relayout_titlebar(window: &WebviewWindow) {
    let win = window.clone();
    let _ = window.run_on_main_thread(move || {
        let Ok(raw_ns_window) = win.ns_window() else {
            return;
        };
        let ns_window: &NSWindow = unsafe { &*(raw_ns_window as *const NSWindow) };
        apply_traffic_light_geometry(&win, ns_window);
        if !is_window_fullscreen(ns_window) {
            let mouse_in_screen = NSEvent::mouseLocation();
            let window_frame = ns_window.frame();
            let local_x = mouse_in_screen.x - window_frame.origin.x;
            let local_y_from_top = window_frame.origin.y + window_frame.size.height - mouse_in_screen.y;
            let in_hover_zone = local_x >= 0.0
                && local_x <= HOVER_ZONE_WIDTH
                && local_y_from_top >= 0.0
                && local_y_from_top <= TITLEBAR_HEIGHT;
            if !in_hover_zone {
                set_traffic_lights_alpha(ns_window, 0.0, false);
            }
        }
    });
}
