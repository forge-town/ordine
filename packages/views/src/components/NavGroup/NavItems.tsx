import { Link } from "@tanstack/react-router";
import { SidebarMenu, SidebarMenuButton, SidebarMenuItem } from "@repo/ui/sidebar";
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
}) => (
  <SidebarMenu>
    {items.map((item) => {
      const Icon = item.icon;
      const labelText = t(item.labelKey);
      const isActive = item.exact
        ? currentPath === item.to
        : currentPath === item.to || (item.to !== "/" && currentPath.startsWith(item.to));

      return (
        <SidebarMenuItem key={item.to}>
          <SidebarMenuButton
            className="h-8 rounded-lg text-[13px] data-[active=true]:font-medium"
            isActive={isActive}
            render={<Link to={item.to as "/"} />}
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
);
