import { Settings } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Link } from "@tanstack/react-router";
import { SidebarMenuButton, SidebarMenuItem } from "@repo/ui/sidebar";

export const DefaultFooter = ({
  active,
  onNavigate: handleNavigate,
}: {
  active: boolean;
  onNavigate: () => void;
}) => {
  const { t } = useTranslation();

  return (
    <SidebarMenuItem>
      <SidebarMenuButton
        className="h-8 gap-2 text-sm text-foreground/70 transition-colors hover:bg-sidebar-accent hover:text-foreground data-active:bg-sidebar-accent data-active:text-foreground"
        data-testid="sidebar-nav-settings"
        isActive={active}
        render={<Link preload="intent" preloadDelay={30} to="/settings" onClick={handleNavigate} />}
        tooltip={t("nav.settings")}
      >
        <Settings className="size-4 shrink-0" />
        <span className="min-w-0 flex-1 truncate group-data-[collapsible=icon]/sidebar:hidden">
          {t("nav.settings")}
        </span>
      </SidebarMenuButton>
    </SidebarMenuItem>
  );
};
