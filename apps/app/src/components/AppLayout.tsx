import { useEffect, type CSSProperties, type ReactNode } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { ResultAsync } from "neverthrow";
import { SidebarInset, SidebarProvider } from "@repo/ui/sidebar";
import { AppErrorBoundary } from "@repo/views/AppErrorBoundary";
import { AppSidebar } from "./AppSidebar";
import { ToastContainer } from "@repo/views/ToastContainer";
import { toastStore, ToastStoreProvider } from "@repo/views/store/toastStore";
import { SidebarStoreProvider } from "@repo/views/store/sidebarStore";
import { SearchPipelineDialog } from "@repo/views/SearchPipelineDialog";
import { AutonomyStoreProvider } from "@repo/views/store/autonomyStore";
import {
  NotificationStoreProvider,
  ToastNotificationBridge,
} from "@repo/views/store/notificationStore";
import { ThemeApplier, ThemeStoreProvider } from "@repo/views/store/themeStore";
import { GlobalAgentDrawer, GlobalAgentSurface } from "@repo/views/GlobalAgentControl";
import { AppStatusBar } from "@repo/views/AppStatusBar";
import { StatusBarExecutionPopover, WorkspaceTabBar } from "@repo/views/WorkspaceTabBar";

import { NewPipelineDialog } from "./NewPipelineDialog";

const APP_SHELL_STYLE = {
  "--app-status-bar-height": "1.75rem",
} as CSSProperties;

export const AppLayout = ({
  canvasMode = false,
  children,
}: {
  canvasMode?: boolean;
  children: ReactNode;
}) => {
  useEffect(() => {
    const handleContextMenu = (event: MouseEvent) => {
      if (event.defaultPrevented) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.isContentEditable || target.closest("input, textarea, [contenteditable='true']"))
      ) {
        return;
      }
      event.preventDefault();
    };
    document.addEventListener("contextmenu", handleContextMenu);

    return () => {
      document.removeEventListener("contextmenu", handleContextMenu);
    };
  }, []);

  const router = useRouter();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const handleGoHome = () => {
    void ResultAsync.fromPromise(router.navigate({ to: "/" }), () => null).then((result) => {
      if (result.isErr() && globalThis.location !== undefined) {
        globalThis.location.assign("/");
      }
    });
  };

  return (
    <ThemeStoreProvider>
      <NotificationStoreProvider>
        <AutonomyStoreProvider>
          <ToastStoreProvider>
            <SidebarStoreProvider>
              <ThemeApplier />
              <ToastNotificationBridge toastStore={toastStore} />
              <div
                className="flex h-svh w-full flex-col overflow-hidden"
                data-slot="app-shell"
                style={APP_SHELL_STYLE}
              >
                <SidebarProvider
                  className="min-h-0 flex-1 overflow-hidden"
                  defaultWidth={236}
                  maxWidth={360}
                  minWidth={200}
                  widthStorageKey="ordine.sidebar.width"
                >
                  <AppSidebar />
                  <SidebarInset className="h-full min-h-0 min-w-0 overflow-hidden">
                    <WorkspaceTabBar>
                      <GlobalAgentSurface />
                    </WorkspaceTabBar>
                    <div className="relative flex min-h-0 flex-1 overflow-hidden">
                      <div
                        className={
                          canvasMode
                            ? "relative min-h-0 min-w-0 flex-1 overflow-hidden"
                            : "relative min-h-0 min-w-0 flex-1 overflow-auto"
                        }
                      >
                        <AppErrorBoundary resetKey={pathname} onGoHome={handleGoHome}>
                          {children}
                        </AppErrorBoundary>
                      </div>
                      <GlobalAgentDrawer />
                    </div>
                  </SidebarInset>
                  <ToastContainer />
                  <SearchPipelineDialog />
                  <NewPipelineDialog />
                </SidebarProvider>
                <AppStatusBar executionSlot={<StatusBarExecutionPopover />} />
              </div>
            </SidebarStoreProvider>
          </ToastStoreProvider>
        </AutonomyStoreProvider>
      </NotificationStoreProvider>
    </ThemeStoreProvider>
  );
};
