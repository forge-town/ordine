"use client";
import * as React from "react";
import { cva } from "class-variance-authority";

export const SIDEBAR_COOKIE_NAME = "sidebar_state";

export const SIDEBAR_COOKIE_MAX_AGE = 60 * 60 * 24 * 7;

export const SIDEBAR_DEFAULT_WIDTH = 256;

export const SIDEBAR_MIN_WIDTH = 48;

export const SIDEBAR_MAX_WIDTH = 384;

export const SIDEBAR_AUTO_COLLAPSE_WIDTH = 64;

export const SIDEBAR_WIDTH_MOBILE = "18rem";

export const SIDEBAR_WIDTH_ICON = "3rem";

export const SIDEBAR_WIDTH_ICON_PX = 48;

export const SIDEBAR_KEYBOARD_SHORTCUT = "b";

export const SIDEBAR_KEYBOARD_RESIZE_STEP = 16;

export const clampSidebarWidth = (width: number, minWidth: number, maxWidth: number) =>
  Math.min(maxWidth, Math.max(minWidth, width));

export type SidebarContextProps = {
  state: "expanded" | "collapsed";
  open: boolean;
  setOpen: (open: boolean) => void;
  openMobile: boolean;
  setOpenMobile: (open: boolean) => void;
  isMobile: boolean;
  toggleSidebar: () => void;
  width: number;
  minWidth: number;
  maxWidth: number;
  isResizing: boolean;
  setIsResizing: (isResizing: boolean) => void;
  setLiveWidth: (width: number) => number;
  commitWidth: (width: number) => void;
};

export const SidebarContext = React.createContext<SidebarContextProps | null>(null);

export const sidebarMenuButtonVariants = cva(
  "peer/menu-button group/menu-button flex w-full items-center gap-2 overflow-hidden rounded-md p-2 text-left text-sm ring-sidebar-ring outline-hidden transition-[width,height,padding] group-has-data-[sidebar=menu-action]/menu-item:pr-8 group-data-[collapsible=icon]:size-8! group-data-[collapsible=icon]:p-2! hover:bg-sidebar-accent hover:text-sidebar-accent-foreground focus-visible:ring-2 active:bg-sidebar-accent active:text-sidebar-accent-foreground disabled:pointer-events-none disabled:opacity-50 aria-disabled:pointer-events-none aria-disabled:opacity-50 data-open:hover:bg-sidebar-accent data-open:hover:text-sidebar-accent-foreground data-active:bg-sidebar-accent data-active:font-medium data-active:text-sidebar-accent-foreground [&_svg]:size-4 [&_svg]:shrink-0 [&>span:last-child]:truncate",
  {
    variants: {
      variant: {
        default: "hover:bg-sidebar-accent hover:text-sidebar-accent-foreground",
        outline:
          "bg-background shadow-[0_0_0_1px_hsl(var(--sidebar-border))] hover:bg-sidebar-accent hover:text-sidebar-accent-foreground hover:shadow-[0_0_0_1px_hsl(var(--sidebar-accent))]",
      },
      size: {
        default: "h-8 text-sm",
        sm: "h-7 text-xs",
        lg: "h-12 text-sm group-data-[collapsible=icon]:p-0!",
      },
    },
    defaultVariants: {
      variant: "default",
      size: "default",
    },
  },
);
