import { useEffect, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useStore } from "zustand";
import { Activity, CalendarClock, Orbit, Search, Workflow } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@repo/ui/sidebar";
import { cn } from "@repo/ui/lib/utils";
import { executionActivityStore } from "../execution/executionActivity";
import { useWorkspaceScopeKey } from "../hooks/useWorkspace";
import { useOptionalPlatform } from "../platform";
import { useSidebarStore } from "../store/sidebarStore";
import { workspaceTabsStore } from "../store/workspaceTabsStore";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { DefaultFooter } from "./DefaultFooter";
import { SidebarOrdersSection } from "./SidebarOrdersSection";

const SETTINGS_PATHS = [
  "/settings",
  "/agents",
  "/runtimes",
  "/skills",
  "/connectors",
  "/components",
  "/distillations",
  "/usage",
] as const;

export interface AppSidebarProps {
  footer?: ReactNode;
  onSearch?: () => void;
}

export const AppSidebar = ({ footer, onSearch: handleSearch }: AppSidebarProps) => {
  const currentPath = useRouterState({ select: (state) => state.location.pathname });
  const { t } = useTranslation();
  const platform = useOptionalPlatform();
  const isWebCloud = platform?.clientSurface === "web-cloud";
  const { state: sidebarState, isMobile, setOpenMobile } = useSidebar();
  const tabScopeKey = useWorkspaceScopeKey();
  const isWorkspaceEmpty = useStore(workspaceTabsStore, (state) =>
    Boolean(state.emptyByWorkspace[tabScopeKey]),
  );
  const handleNavigationClick = () => {
    workspaceTabsStore.getState().exitEmptyState(tabScopeKey);
    if (isMobile) setOpenMobile(false);
  };
  const store = useSidebarStore();
  const handleSidebarLocationChange = useStore(store, (state) => state.handleSidebarLocationChange);
  const handleDefaultSearch = useStore(store, (state) => state.handleSearchButtonClick);
  const handleSearchClick = handleSearch ?? handleDefaultSearch;
  const activeJobCount = useStore(executionActivityStore, (state) => state.activeJobCount);

  const isSettingsActive =
    !isWorkspaceEmpty &&
    SETTINGS_PATHS.some((prefix) => currentPath === prefix || currentPath.startsWith(`${prefix}/`));
  const isOrdersActive =
    !isWorkspaceEmpty && (currentPath === "/orders" || currentPath.startsWith("/orders/"));
  const isJobsActive =
    !isWorkspaceEmpty &&
    (currentPath === "/pipelines/jobs" || currentPath.startsWith("/pipelines/jobs/"));
  const isScheduleActive =
    !isWorkspaceEmpty && (currentPath === "/schedule" || currentPath.startsWith("/schedule/"));
  const isPipelinesActive =
    !isWorkspaceEmpty &&
    !isJobsActive &&
    (currentPath === "/pipelines" ||
      currentPath === "/canvas" ||
      currentPath.startsWith("/pipelines/"));

  useEffect(() => {
    handleSidebarLocationChange(currentPath);
  }, [currentPath, handleSidebarLocationChange]);

  return (
    <>
      {sidebarState === "collapsed" && !isMobile && !isWebCloud ? (
        <>
          <div
            aria-hidden="true"
            className="fixed top-0 left-0 z-30 hidden h-[38px] w-(--sidebar-width-icon) border-b border-border/70 bg-background"
            data-slot="sidebar-collapsed-header-cap"
            data-tauri-drag-region=""
            data-testid="sidebar-collapsed-header-cap"
          />
          <div
            className="fixed top-0 left-[76px] z-50 hidden h-[38px] items-center gap-1"
            data-slot="sidebar-collapsed-trigger"
            data-testid="sidebar-collapsed-controls"
          >
            <SidebarTrigger className="size-7 shrink-0 rounded-md text-foreground/75 shadow-none hover:bg-foreground/[0.06] hover:text-foreground focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-inset" />
            <span aria-hidden="true" className="ml-1 h-3.5 w-px bg-border/80" />
          </div>
        </>
      ) : null}

      <Sidebar className="border-r border-border/70 bg-sidebar" collapsible="icon">
        {isWebCloud ? null : (
          <div
            className="flex h-[38px] shrink-0 items-center justify-start px-2.5"
            data-slot="sidebar-titlebar"
            data-tauri-drag-region=""
          >
            <SidebarTrigger className="size-7 shrink-0 rounded-md text-foreground/70 shadow-none hover:text-foreground focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-inset" />
          </div>
        )}

        <SidebarHeader
          className={cn(
            "px-2 pb-1 group-data-[collapsible=icon]/sidebar:px-2 group-data-[collapsible=icon]/sidebar:pt-2",
            isWebCloud ? "pt-2.5" : "pt-1.5",
          )}
        >
          <div className="flex h-8 items-center gap-1 group-data-[collapsible=icon]/sidebar:h-auto group-data-[collapsible=icon]/sidebar:flex-col group-data-[collapsible=icon]/sidebar:gap-1">
            <div className="flex min-w-0 flex-1 items-center overflow-hidden group-data-[collapsible=icon]/sidebar:w-full group-data-[collapsible=icon]/sidebar:flex-none group-data-[collapsible=icon]/sidebar:justify-center">
              <WorkspaceSwitcher compact />
            </div>
            <Button
              aria-label={t("nav.search")}
              className="size-7 shrink-0 rounded-md text-foreground/70 hover:text-foreground group-data-[collapsible=icon]/sidebar:size-8"
              data-testid="sidebar-search-button"
              size="icon-sm"
              title={t("nav.search")}
              type="button"
              variant="ghost"
              onClick={handleSearchClick}
            >
              <Search className="size-3.5 group-data-[collapsible=icon]/sidebar:size-4" />
            </Button>
          </div>
        </SidebarHeader>

        <SidebarContent className="gap-1 py-1.5">
          <SidebarGroup className="overflow-hidden px-2 py-1" data-testid="sidebar-primary-nav">
            <SidebarGroupContent>
              <SidebarMenu className="gap-1">
                <SidebarMenuItem>
                  <SidebarMenuButton
                    className="h-8 gap-2 text-xs group-data-[collapsible=icon]/sidebar:justify-center"
                    data-testid="sidebar-nav-orders"
                    isActive={isOrdersActive}
                    render={
                      <Link
                        preload="intent"
                        preloadDelay={30}
                        to="/orders"
                        onClick={handleNavigationClick}
                      />
                    }
                    tooltip={t("nav.orders", { defaultValue: "指令" })}
                  >
                    <Orbit
                      className={cn(
                        "size-4 shrink-0",
                        isOrdersActive ? "text-sidebar-accent-foreground" : "text-muted-foreground",
                      )}
                    />
                    <span className="min-w-0 flex-1 truncate font-medium group-data-[collapsible=icon]/sidebar:hidden">
                      {t("nav.orders", { defaultValue: "指令" })}
                    </span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton
                    className="h-8 gap-2 text-xs group-data-[collapsible=icon]/sidebar:justify-center"
                    data-testid="sidebar-nav-pipelines"
                    isActive={isPipelinesActive}
                    render={
                      <Link
                        preload="intent"
                        preloadDelay={30}
                        to="/pipelines"
                        onClick={handleNavigationClick}
                      />
                    }
                    tooltip={t("nav.pipelines", { defaultValue: "流水线" })}
                  >
                    <Workflow
                      className={cn(
                        "size-4 shrink-0",
                        isPipelinesActive
                          ? "text-sidebar-accent-foreground"
                          : "text-muted-foreground",
                      )}
                    />
                    <span className="min-w-0 flex-1 truncate font-medium group-data-[collapsible=icon]/sidebar:hidden">
                      {t("nav.pipelines", { defaultValue: "流水线" })}
                    </span>
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton
                    className="h-8 gap-2 text-xs group-data-[collapsible=icon]/sidebar:justify-center"
                    data-testid="sidebar-nav-jobs"
                    isActive={isJobsActive}
                    render={
                      <Link
                        preload="intent"
                        preloadDelay={30}
                        to="/pipelines/jobs"
                        onClick={handleNavigationClick}
                      />
                    }
                    tooltip={t("nav.jobs", { defaultValue: "运行记录" })}
                  >
                    <Activity
                      className={cn(
                        "size-4 shrink-0",
                        isJobsActive ? "text-sidebar-accent-foreground" : "text-muted-foreground",
                      )}
                    />
                    <span className="min-w-0 flex-1 truncate font-medium group-data-[collapsible=icon]/sidebar:hidden">
                      {t("nav.jobs", { defaultValue: "运行记录" })}
                    </span>
                    {activeJobCount > 0 ? (
                      <span
                        className="rounded-full bg-cobalt/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-cobalt group-data-[collapsible=icon]/sidebar:hidden"
                        data-testid="sidebar-nav-jobs-badge"
                      >
                        {activeJobCount}
                      </span>
                    ) : null}
                  </SidebarMenuButton>
                </SidebarMenuItem>

                <SidebarMenuItem>
                  <SidebarMenuButton
                    className="h-8 gap-2 text-xs group-data-[collapsible=icon]/sidebar:justify-center"
                    data-testid="sidebar-nav-schedule"
                    isActive={isScheduleActive}
                    render={
                      <Link
                        preload="intent"
                        preloadDelay={30}
                        to="/schedule"
                        onClick={handleNavigationClick}
                      />
                    }
                    tooltip={t("nav.schedule", { defaultValue: "定时任务" })}
                  >
                    <CalendarClock
                      className={cn(
                        "size-4 shrink-0",
                        isScheduleActive
                          ? "text-sidebar-accent-foreground"
                          : "text-muted-foreground",
                      )}
                    />
                    <span className="min-w-0 flex-1 truncate font-medium group-data-[collapsible=icon]/sidebar:hidden">
                      {t("nav.schedule", { defaultValue: "定时任务" })}
                    </span>
                  </SidebarMenuButton>
                </SidebarMenuItem>
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>

          <SidebarOrdersSection onNavigate={handleNavigationClick} />
        </SidebarContent>

        <SidebarFooter className="p-2 pt-1">
          <SidebarMenu className="gap-0.5">
            <DefaultFooter active={isSettingsActive} onNavigate={handleNavigationClick} />
          </SidebarMenu>
          {footer}
        </SidebarFooter>
        <SidebarRail resizable />
      </Sidebar>
    </>
  );
};
