import { SidebarInset, SidebarProvider, SidebarTrigger } from "@repo/ui/sidebar";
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

import { NewPipelineDialog } from "./NewPipelineDialog";

export const AppLayout = ({
  canvasMode = false,
  children,
}: {
  canvasMode?: boolean;
  children: React.ReactNode;
}) => {
  return (
    <ThemeStoreProvider>
      <NotificationStoreProvider>
        <AutonomyStoreProvider>
          <ToastStoreProvider>
            <SidebarStoreProvider>
              <ThemeApplier />
              <ToastNotificationBridge toastStore={toastStore} />
              <SidebarProvider
                defaultWidth={236}
                maxWidth={360}
                minWidth={200}
                widthStorageKey="ordine.sidebar.width"
              >
                <AppSidebar />
                <SidebarInset className="h-svh min-h-0 min-w-0 overflow-hidden">
                  <div
                    className={cn(
                      "relative z-50 flex h-12 shrink-0 items-center border-b border-border px-3 md:hidden",
                      canvasMode && "absolute top-0 left-0 w-fit border-0 px-2",
                    )}
                  >
                    <SidebarTrigger />
                  </div>
                  {canvasMode ? (
                    children
                  ) : (
                    <div className="min-h-0 flex-1 overflow-auto">{children}</div>
                  )}
                  <GlobalAgentSurface />
                </SidebarInset>
                <ToastContainer />
                <SearchPipelineDialog />
                <NewPipelineDialog />
              </SidebarProvider>
            </SidebarStoreProvider>
          </ToastStoreProvider>
        </AutonomyStoreProvider>
      </NotificationStoreProvider>
    </ThemeStoreProvider>
  );
};
