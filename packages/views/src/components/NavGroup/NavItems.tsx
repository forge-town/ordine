import { useState, type FocusEvent } from "react";
import { Link } from "@tanstack/react-router";
import {
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuHighlight,
  SidebarMenuItem,
  useSidebar,
} from "@repo/ui/sidebar";
import { Badge } from "@repo/ui/badge";
import { type NavItem } from "./NavGroup";

export const NavItems = ({
  items,
  currentPath,
  t,
}: {
  items: NavItem[];
  currentPath: string;
  t: (key: string) => string;
}) => {
  const { isMobile, setOpenMobile } = useSidebar();
  const handleNavigationClick = () => {
    if (isMobile) setOpenMobile(false);
  };
  const [focused, setFocused] = useState<string | null>(null);
  const handleItemBlur = () => setFocused(null);
  const active = items.find(
    (item) =>
      currentPath.replace(/\/$/, "") === item.to ||
      (!item.exact && item.to !== "/" && currentPath.startsWith(item.to + "/")),
  )?.to;

  return (
    <SidebarMenuHighlight active={focused ?? active}>
      <SidebarMenu>
        {items.map((item) => {
          const Icon = item.icon;
          const labelText = t(item.labelKey);
          const isActive = active === item.to;
          const handleItemFocus = (event: FocusEvent<HTMLLIElement>) => {
            if (event.target.matches(":focus-visible")) setFocused(item.to);
          };

          return (
            <SidebarMenuItem
              key={item.to}
              highlightValue={item.to}
              onBlur={handleItemBlur}
              onFocus={handleItemFocus}
            >
              <SidebarMenuButton
                className="h-8 rounded-lg text-[13px] hover:bg-transparent active:bg-transparent data-active:bg-transparent data-active:font-medium"
                isActive={isActive}
                render={
                  <Link
                    preload="intent"
                    preloadDelay={30}
                    to={item.to as "/"}
                    onClick={handleNavigationClick}
                  />
                }
                tooltip={labelText}
              >
                <Icon />
                <span>{labelText}</span>
                {item.badge && (
                  <Badge
                    className="ml-auto h-4 px-1.5 text-[10px] group-data-[state=collapsed]/sidebar:hidden"
                    variant="secondary"
                  >
                    {item.badge}
                  </Badge>
                )}
              </SidebarMenuButton>
            </SidebarMenuItem>
          );
        })}
      </SidebarMenu>
    </SidebarMenuHighlight>
  );
};
