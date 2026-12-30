import type { CSSProperties, ReactNode } from "react";
import { useRouter, useRouterState } from "@tanstack/react-router";
import { ResultAsync } from "neverthrow";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@repo/ui/sidebar";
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
import { cn } from "@repo/ui/lib/utils";
import { GlobalAgentSurface } from "@repo/views/GlobalAgentControl";
import { AppStatusBar } from "@repo/views/AppStatusBar";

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
                    <div
                      className={cn(
                        "relative z-50 flex h-12 shrink-0 items-center border-b border-border px-3 md:hidden",
                        canvasMode && "absolute top-0 left-0 w-fit border-0 px-2",
                      )}
                    >
                      <SidebarTrigger />
                    </div>
                    {canvasMode ? (
                      <AppErrorBoundary resetKey={pathname} onGoHome={handleGoHome}>
                        {children}
                      </AppErrorBoundary>
                    ) : (
                      <div className="min-h-0 flex-1 overflow-auto">
                        <AppErrorBoundary resetKey={pathname} onGoHome={handleGoHome}>
                          {children}
                        </AppErrorBoundary>
                      </div>
                    )}
                    <GlobalAgentSurface />
                  </SidebarInset>
                  <ToastContainer />
                  <SearchPipelineDialog />
                  <NewPipelineDialog />
                </SidebarProvider>
                <AppStatusBar />
              </div>
            </SidebarStoreProvider>
          </ToastStoreProvider>
        </AutonomyStoreProvider>
      </NotificationStoreProvider>
    </ThemeStoreProvider>
  );
};
