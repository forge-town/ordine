import { SidebarInset, SidebarProvider, SidebarTrigger } from "@repo/ui/sidebar";
import { AppSidebar } from "./AppSidebar";
import { ToastContainer } from "./ToastContainer";
import { toastStore, ToastStoreProvider } from "../store/toastStore";
import { SidebarStoreProvider } from "../store/sidebarStore";
import { AutonomyStoreProvider } from "../store/autonomyStore";
import { NotificationStoreProvider, ToastNotificationBridge } from "../store/notificationStore";
import { ThemeApplier, ThemeStoreProvider } from "../store/themeStore";
import { SearchPipelineDialog } from "./SearchPipelineDialog";
import { GlobalAgentSurface } from "./GlobalAgentControl";

export const AppLayout = ({ children }: { children: React.ReactNode }) => {
  return (
    <ThemeStoreProvider>
      <NotificationStoreProvider>
        <AutonomyStoreProvider>
          <ToastStoreProvider>
            <SidebarStoreProvider>
              <ThemeApplier />
              <ToastNotificationBridge toastStore={toastStore} />
              <SidebarProvider widthStorageKey="ordine.sidebar.width">
                <AppSidebar />
                <SidebarInset className="h-svh min-w-0 overflow-hidden">
                  <div className="flex h-12 shrink-0 items-center border-b px-3 md:hidden">
                    <SidebarTrigger />
                  </div>
                  <div className="relative min-h-0 flex-1 overflow-auto">{children}</div>
                  <GlobalAgentSurface />
                </SidebarInset>
                <ToastContainer />
                <SearchPipelineDialog />
              </SidebarProvider>
            </SidebarStoreProvider>
          </ToastStoreProvider>
        </AutonomyStoreProvider>
      </NotificationStoreProvider>
    </ThemeStoreProvider>
  );
};
