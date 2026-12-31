import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppErrorBoundary } from "@repo/views/AppErrorBoundary";
import { ServerGate } from "./components/ServerGate";
import { DesktopWorkspace } from "./components/DesktopWorkspace";
import { RemoteWebShell } from "./web/RemoteWebShell";
import "./plugins/init";
import "./lib/i18n";
import "./styles.css";

const isTauriRuntime =
  globalThis.window !== undefined && "__TAURI_INTERNALS__" in globalThis.window;

if (isTauriRuntime && navigator.userAgent.includes("Macintosh")) {
  document.documentElement.dataset.titlebar = "overlay";
}

document.addEventListener("contextmenu", (event) => {
  if (event.defaultPrevented) return;
  const target = event.target;
  if (
    target instanceof HTMLElement &&
    (target.isContentEditable || target.closest("input, textarea, [contenteditable='true']"))
  ) {
    return;
  }
  event.preventDefault();
});

const rootElement = document.querySelector("#root");
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <AppErrorBoundary>
        {isTauriRuntime ? (
          <ServerGate>
            <DesktopWorkspace />
          </ServerGate>
        ) : (
          <RemoteWebShell />
        )}
      </AppErrorBoundary>
    </StrictMode>,
  );
}
