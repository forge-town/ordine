import { useEffect, type ReactNode } from "react";
import { Link, useRouterState } from "@tanstack/react-router";
import { useStore } from "zustand";
import { Search, Settings } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarTrigger,
  useSidebar,
} from "@repo/ui/sidebar";
import { useSidebarStore } from "../store/sidebarStore";
import { SidebarPipelinesList } from "./SidebarPipelinesList";
import { SidebarRunningPipelines } from "./SidebarRunningPipelines";
import { WorkspaceSwitcher } from "./WorkspaceSwitcher";
import { NotificationCenter } from "./NotificationCenter";
import { DefaultFooter } from "./DefaultFooter";

const SETTINGS_PATHS = [
  "/settings",
  "/pipelines",
  "/schedule",
  "/assistant",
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
  onNewPipeline?: () => void;
  onSearch?: () => void;
}

export const AppSidebar = ({
  footer,
  onNewPipeline: handleNewPipeline,
  onSearch: handleSearch,
}: AppSidebarProps) => {
  const currentPath = useRouterState({ select: (state) => state.location.pathname });
  const { t } = useTranslation();
  const { state: sidebarState, isMobile, setOpenMobile } = useSidebar();
  const handleNavigationClick = () => {
    if (isMobile) setOpenMobile(false);
  };
  const store = useSidebarStore();
  const handleSidebarLocationChange = useStore(store, (state) => state.handleSidebarLocationChange);
  const handleDefaultSearch = useStore(store, (state) => state.handleSearchButtonClick);
  const handleSearchClick = handleSearch ?? handleDefaultSearch;
  const isSettingsActive =
    currentPath === "/settings" ||
    (SETTINGS_PATHS.some(
      (prefix) => currentPath === prefix || currentPath.startsWith(`${prefix}/`),
    ) &&
      !currentPath.startsWith("/pipelines/jobs/"));

  useEffect(() => {
    handleSidebarLocationChange(currentPath);
  }, [currentPath, handleSidebarLocationChange]);

  return (
    <>
      {sidebarState === "collapsed" && !isMobile ? (
        <div
          className="fixed top-0 left-[76px] z-50 hidden h-[38px] items-center gap-1"
          data-slot="sidebar-collapsed-trigger"
          data-testid="sidebar-collapsed-controls"
        >
          <SidebarTrigger className="size-7 shrink-0 rounded-md text-foreground/75 shadow-none hover:bg-foreground/[0.06] hover:text-foreground active:translate-y-0! focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-inset" />
          <span aria-hidden="true" className="ml-1 h-3.5 w-px bg-border/80" />
        </div>
      ) : null}

      <Sidebar className="border-r border-border/70 bg-sidebar" collapsible="icon">
        <div
          className="flex h-[38px] shrink-0 items-center justify-start px-2.5"
          data-slot="sidebar-titlebar"
          data-tauri-drag-region=""
        >
          <SidebarTrigger className="size-7 shrink-0 rounded-md text-foreground/70 shadow-none hover:text-foreground active:translate-y-0! focus-visible:border-transparent focus-visible:ring-2 focus-visible:ring-inset" />
        </div>

        <SidebarHeader className="px-2 pb-1 pt-1.5 group-data-[collapsible=icon]/sidebar:px-2 group-data-[collapsible=icon]/sidebar:pt-1">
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
          <SidebarPipelinesList
            currentPath={currentPath}
            onNavigate={handleNavigationClick}
            onNewPipeline={handleNewPipeline}
          />
          <SidebarRunningPipelines currentPath={currentPath} onNavigate={handleNavigationClick} />
        </SidebarContent>

        <SidebarFooter className="p-2 pt-1">
          <SidebarMenu>
            <SidebarMenuItem>
              <NotificationCenter />
            </SidebarMenuItem>
            {footer != null && (
              <SidebarMenuItem>
                <SidebarMenuButton
                  className="h-8 text-foreground/70"
                  isActive={isSettingsActive}
                  render={
                    <Link
                      preload="intent"
                      preloadDelay={30}
                      to="/settings"
                      onClick={handleNavigationClick}
                    />
                  }
                  tooltip={t("nav.settings")}
                >
                  <Settings />
                  <span>{t("nav.settings")}</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            )}
          </SidebarMenu>
          {footer ?? <DefaultFooter active={isSettingsActive} onNavigate={handleNavigationClick} />}
        </SidebarFooter>
        <SidebarRail resizable />
      </Sidebar>
    </>
  );
};
