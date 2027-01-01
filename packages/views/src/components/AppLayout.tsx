import type { CSSProperties, ReactNode } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { ResultAsync } from "neverthrow";
import { SidebarInset, SidebarProvider } from "@repo/ui/sidebar";
import { useDisableBrowserContextMenu } from "../hooks/useDisableBrowserContextMenu";
import { useRuntimeCatalog } from "../hooks/useRuntimeCatalog";
import { useOptionalPlatform } from "../platform";
import { AppErrorBoundary } from "./AppErrorBoundary";
import { AppSidebar } from "./AppSidebar";
import { ToastContainer } from "./ToastContainer";
import { toastStore, ToastStoreProvider } from "../store/toastStore";
import { SidebarStoreProvider } from "../store/sidebarStore";
import { AutonomyStoreProvider } from "../store/autonomyStore";
import { NotificationStoreProvider, ToastNotificationBridge } from "../store/notificationStore";
import { ThemeApplier, ThemeStoreProvider } from "../store/themeStore";
import { SearchPipelineDialog } from "./SearchPipelineDialog";
import { GlobalAgentDrawer, GlobalAgentSurface } from "./GlobalAgentControl";
import { AppStatusBar } from "./AppStatusBar";
import { NotificationCenter } from "./NotificationCenter";
import {
  StatusBarExecutionPopover,
  WorkspaceContentPane,
  WorkspaceTabBar,
} from "./WorkspaceTabBar";

const APP_SHELL_STYLE = {
  "--app-status-bar-height": "1.75rem",
} as CSSProperties;

export const AppLayout = ({ children }: { children: ReactNode }) => {
  useDisableBrowserContextMenu();
  useRuntimeCatalog();
  const platform = useOptionalPlatform();
  const isWebCloud = platform?.clientSurface === "web-cloud";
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
                data-client-surface={isWebCloud ? "web-cloud" : "desktop"}
                data-slot="app-shell"
                style={APP_SHELL_STYLE}
              >
                <SidebarProvider
                  className="min-h-0 flex-1 overflow-hidden"
                  widthStorageKey="ordine.sidebar.width"
                >
                  <AppSidebar />
                  <SidebarInset className="h-full min-h-0 min-w-0 overflow-hidden">
                    <WorkspaceTabBar>
                      <GlobalAgentSurface />
                    </WorkspaceTabBar>
                    <div className="relative flex min-h-0 flex-1 overflow-hidden">
                      <div className="relative min-h-0 min-w-0 flex-1 overflow-auto">
                        <AppErrorBoundary resetKey={pathname} onGoHome={handleGoHome}>
                          <WorkspaceContentPane>{children}</WorkspaceContentPane>
                        </AppErrorBoundary>
                      </div>
                      <GlobalAgentDrawer />
                    </div>
                  </SidebarInset>
                  <ToastContainer />
                  <SearchPipelineDialog />
                </SidebarProvider>
                <AppStatusBar
                  executionSlot={<StatusBarExecutionPopover />}
                  notificationSlot={<NotificationCenter variant="status-bar" />}
                />
              </div>
            </SidebarStoreProvider>
          </ToastStoreProvider>
        </AutonomyStoreProvider>
      </NotificationStoreProvider>
    </ThemeStoreProvider>
  );
};
