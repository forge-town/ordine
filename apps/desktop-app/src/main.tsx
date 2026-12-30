import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppErrorBoundary } from "@repo/views/AppErrorBoundary";
import { ServerGate } from "./components/ServerGate";
import { DesktopWorkspace } from "./components/DesktopWorkspace";
import "./plugins/init";
import "./lib/i18n";
import "./styles.css";

if (navigator.userAgent.includes("Macintosh")) {
  document.documentElement.dataset.titlebar = "overlay";
}

const rootElement = document.querySelector("#root");
if (rootElement) {
  createRoot(rootElement).render(
    <StrictMode>
      <AppErrorBoundary>
        <ServerGate>
          <DesktopWorkspace />
        </ServerGate>
      </AppErrorBoundary>
    </StrictMode>,
  );
}
