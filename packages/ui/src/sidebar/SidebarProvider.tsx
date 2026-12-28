"use client";
import { browserStorage } from "../lib/browserStorage";
import * as React from "react";
import { useIsMobile } from "../hooks/use-mobile";
import { cn } from "../lib/utils";
import {
  SIDEBAR_COOKIE_NAME,
  SIDEBAR_COOKIE_MAX_AGE,
  SIDEBAR_DEFAULT_WIDTH,
  SIDEBAR_MIN_WIDTH,
  SIDEBAR_MAX_WIDTH,
  SIDEBAR_WIDTH_ICON,
  SIDEBAR_WIDTH_ICON_PX,
  SIDEBAR_KEYBOARD_SHORTCUT,
  clampSidebarWidth,
  type SidebarContextProps,
  SidebarContext,
} from "./sidebarState";

export function SidebarProvider({
  defaultOpen = true,
  open: openProp,
  onOpenChange: setOpenProp,
  defaultWidth = SIDEBAR_DEFAULT_WIDTH,
  minWidth = SIDEBAR_MIN_WIDTH,
  maxWidth = SIDEBAR_MAX_WIDTH,
  widthStorageKey,
  className,
  style,
  children,
  ...props
}: React.ComponentProps<"div"> & {
  defaultOpen?: boolean;
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultWidth?: number;
  minWidth?: number;
  maxWidth?: number;
  widthStorageKey?: string;
}) {
  const isMobile = useIsMobile();
  const [openMobile, setOpenMobile] = React.useState(false);
  const resolvedMinWidth = Math.min(minWidth, maxWidth);
  const resolvedMaxWidth = Math.max(minWidth, maxWidth);
  const resolvedDefaultWidth = clampSidebarWidth(defaultWidth, resolvedMinWidth, resolvedMaxWidth);
  const wrapperRef = React.useRef<HTMLDivElement>(null);
  const [width, setWidth] = React.useState(resolvedDefaultWidth);
  const [isResizing, setIsResizing] = React.useState(false);

  // This is the internal state of the sidebar.
  // We use openProp and setOpenProp for control from outside the component.
  const [_open, _setOpen] = React.useState(defaultOpen);
  const open = openProp ?? _open;
  const setOpen = React.useCallback(
    (value: boolean | ((value: boolean) => boolean)) => {
      const openState = typeof value === "function" ? value(open) : value;
      if (setOpenProp) {
        setOpenProp(openState);
      } else {
        _setOpen(openState);
      }

      // This sets the cookie to keep the sidebar state.
      document.cookie = `${SIDEBAR_COOKIE_NAME}=${openState}; path=/; max-age=${SIDEBAR_COOKIE_MAX_AGE}`;
    },
    [setOpenProp, open],
  );

  // Helper to toggle the sidebar.
  const toggleSidebar = React.useCallback(() => {
    return isMobile ? setOpenMobile((open) => !open) : setOpen((open) => !open);
  }, [isMobile, setOpen, setOpenMobile]);

  const setLiveWidth = React.useCallback(
    (nextWidth: number) => {
      const clampedWidth = clampSidebarWidth(nextWidth, SIDEBAR_WIDTH_ICON_PX, resolvedMaxWidth);
      wrapperRef.current?.style.setProperty("--sidebar-width", `${clampedWidth}px`);

      return clampedWidth;
    },
    [resolvedMaxWidth],
  );

  const commitWidth = React.useCallback(
    (nextWidth: number) => {
      const clampedWidth = Math.round(
        clampSidebarWidth(nextWidth, resolvedMinWidth, resolvedMaxWidth),
      );
      setLiveWidth(clampedWidth);
      setWidth(clampedWidth);
      if (widthStorageKey) {
        browserStorage.setItem(widthStorageKey, String(clampedWidth));
      }
    },
    [resolvedMaxWidth, resolvedMinWidth, setLiveWidth, widthStorageKey],
  );

  React.useEffect(() => {
    if (!widthStorageKey) return;

    const storedValue = browserStorage.getItem(widthStorageKey);
    if (storedValue === null) return;

    const storedWidth = Number(storedValue);
    if (!Number.isFinite(storedWidth)) return;

    const clampedWidth = Math.round(
      clampSidebarWidth(storedWidth, resolvedMinWidth, resolvedMaxWidth),
    );
    setLiveWidth(clampedWidth);
    setWidth(clampedWidth);
    if (clampedWidth !== storedWidth) {
      browserStorage.setItem(widthStorageKey, String(clampedWidth));
    }
  }, [resolvedMaxWidth, resolvedMinWidth, setLiveWidth, widthStorageKey]);

  // Adds a keyboard shortcut to toggle the sidebar.
  React.useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === SIDEBAR_KEYBOARD_SHORTCUT && (event.metaKey || event.ctrlKey)) {
        event.preventDefault();
        toggleSidebar();
      }
    };

    window.addEventListener("keydown", handleKeyDown);

    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [toggleSidebar]);

  // We add a state so that we can do data-state="expanded" or "collapsed".
  // This makes it easier to style the sidebar with Tailwind classes.
  const state = open ? "expanded" : "collapsed";

  const contextValue = React.useMemo<SidebarContextProps>(
    () => ({
      state,
      open,
      setOpen,
      isMobile,
      openMobile,
      setOpenMobile,
      toggleSidebar,
      width,
      minWidth: resolvedMinWidth,
      maxWidth: resolvedMaxWidth,
      isResizing,
      setIsResizing,
      setLiveWidth,
      commitWidth,
    }),
    [
      state,
      open,
      setOpen,
      isMobile,
      openMobile,
      setOpenMobile,
      toggleSidebar,
      width,
      resolvedMinWidth,
      resolvedMaxWidth,
      isResizing,
      setLiveWidth,
      commitWidth,
    ],
  );

  return (
    <SidebarContext.Provider value={contextValue}>
      <div
        ref={wrapperRef}
        data-slot="sidebar-wrapper"
        data-resizing={isResizing ? "true" : "false"}
        style={
          {
            "--sidebar-width": `${resolvedDefaultWidth}px`,
            "--sidebar-width-icon": SIDEBAR_WIDTH_ICON,
            ...style,
          } as React.CSSProperties
        }
        className={cn(
          "group/sidebar-wrapper flex min-h-svh w-full has-data-[variant=inset]:bg-sidebar",
          className,
        )}
        {...props}
      >
        {children}
      </div>
    </SidebarContext.Provider>
  );
}
