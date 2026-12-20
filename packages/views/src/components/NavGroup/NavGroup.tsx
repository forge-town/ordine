import type { ElementType } from "react";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarSeparator,
} from "@repo/ui/sidebar";
import { NavItems } from "./NavItems";

export interface NavItem {
  labelKey: string;
  icon: ElementType;
  to: string;
  badge?: string;
  exact?: boolean;
}

export const NavGroup = ({
  ariaLabel,
  label,
  items,
  currentPath,
  separated = false,
  t,
}: {
  ariaLabel: string;
  label?: string;
  items: NavItem[];
  currentPath: string;
  separated?: boolean;
  t: (key: string) => string;
}) => (
  <>
    {separated && <SidebarSeparator className="my-1 bg-sidebar-border/60" />}
    <SidebarGroup aria-label={ariaLabel} className="px-2! py-0!">
      {label && (
        <SidebarGroupLabel className="h-8 px-2 text-[10px] font-semibold uppercase tracking-[0.12em] text-foreground/70 group-data-[collapsible=icon]:sr-only">
          {label}
        </SidebarGroupLabel>
      )}
      <SidebarGroupContent>
        <NavItems currentPath={currentPath} items={items} t={t} />
      </SidebarGroupContent>
    </SidebarGroup>
  </>
);
