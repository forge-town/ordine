"use client";
import * as React from "react";
import { cn } from "../lib/utils";
import { useSidebar } from "./useSidebar";
import {
  SIDEBAR_AUTO_COLLAPSE_WIDTH,
  SIDEBAR_WIDTH_ICON_PX,
  SIDEBAR_KEYBOARD_RESIZE_STEP,
} from "./sidebarState";

export function SidebarRail({
  className,
  resizable = false,
  autoCollapseWidth = SIDEBAR_AUTO_COLLAPSE_WIDTH,
  side = "left",
  onClick,
  onKeyDown,
  onPointerCancel,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  "aria-label": ariaLabel,
  role,
  tabIndex,
  title,
  ...props
}: React.ComponentProps<"button"> & {
  autoCollapseWidth?: number;
  resizable?: boolean;
  side?: "left" | "right";
}) {
  const {
    open,
    setOpen,
    toggleSidebar,
    width,
    minWidth,
    maxWidth,
    isResizing,
    setIsResizing,
    setLiveWidth,
    commitWidth,
  } = useSidebar();
  const dragStateRef = React.useRef<{
    pointerId: number;
    startClientX: number;
    startWidth: number;
    liveWidth: number;
    initialOpen: boolean;
    autoCollapsed: boolean;
    moved: boolean;
  } | null>(null);
  const suppressClickRef = React.useRef(false);

  const clearDragStyles = React.useCallback(() => {
    document.body.style.removeProperty("cursor");
    document.body.style.removeProperty("user-select");
  }, []);

  React.useEffect(() => clearDragStyles, [clearDragStyles]);

  const handleClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    if (suppressClickRef.current) {
      suppressClickRef.current = false;
      event.preventDefault();
      event.stopPropagation();

      return;
    }

    onClick?.(event);
    if (!event.defaultPrevented) toggleSidebar();
  };

  const handlePointerDown = (event: React.PointerEvent<HTMLButtonElement>) => {
    onPointerDown?.(event);
    if (!resizable || event.defaultPrevented || event.button !== 0) return;

    event.preventDefault();
    event.currentTarget.setPointerCapture?.(event.pointerId);
    const startWidth = open ? width : SIDEBAR_WIDTH_ICON_PX;
    dragStateRef.current = {
      pointerId: event.pointerId,
      startClientX: event.clientX,
      startWidth,
      liveWidth: startWidth,
      initialOpen: open,
      autoCollapsed: false,
      moved: false,
    };
    suppressClickRef.current = false;
    setIsResizing(true);
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
  };

  const handlePointerMove = (event: React.PointerEvent<HTMLButtonElement>) => {
    onPointerMove?.(event);
    const dragState = dragStateRef.current;
    if (!resizable || !dragState || event.pointerId !== dragState.pointerId) return;

    const pointerDelta = event.clientX - dragState.startClientX;
    const widthDelta = side === "left" ? pointerDelta : -pointerDelta;
    if (!dragState.moved && Math.abs(widthDelta) < 4) return;

    dragState.moved = true;
    dragState.liveWidth = setLiveWidth(dragState.startWidth + widthDelta);
    if (
      dragState.initialOpen &&
      !dragState.autoCollapsed &&
      dragState.liveWidth <= autoCollapseWidth
    ) {
      dragState.autoCollapsed = true;
      setOpen(false);
    } else if (!dragState.initialOpen && dragState.liveWidth > autoCollapseWidth) {
      setOpen(true);
    }
  };

  const finishPointerDrag = (event: React.PointerEvent<HTMLButtonElement>) => {
    const dragState = dragStateRef.current;
    if (!dragState || event.pointerId !== dragState.pointerId) return;

    event.currentTarget.releasePointerCapture?.(event.pointerId);
    dragStateRef.current = null;
    setIsResizing(false);
    clearDragStyles();

    if (!dragState.moved) {
      setLiveWidth(width);

      return;
    }

    suppressClickRef.current = true;
    globalThis.setTimeout(() => {
      suppressClickRef.current = false;
    }, 0);

    if (dragState.autoCollapsed) {
      setOpen(false);
      setLiveWidth(width);

      return;
    }

    setOpen(true);
    const commit = () => commitWidth(dragState.liveWidth);
    if (globalThis.requestAnimationFrame) {
      globalThis.requestAnimationFrame(commit);
    } else {
      globalThis.setTimeout(commit, 0);
    }
  };

  const handlePointerUp = (event: React.PointerEvent<HTMLButtonElement>) => {
    onPointerUp?.(event);
    finishPointerDrag(event);
  };

  const handlePointerCancel = (event: React.PointerEvent<HTMLButtonElement>) => {
    onPointerCancel?.(event);
    const dragState = dragStateRef.current;
    if (!dragState || event.pointerId !== dragState.pointerId) return;

    event.currentTarget.releasePointerCapture?.(event.pointerId);
    dragStateRef.current = null;
    setOpen(dragState.initialOpen);
    setLiveWidth(width);
    setIsResizing(false);
    clearDragStyles();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLButtonElement>) => {
    onKeyDown?.(event);
    if (!resizable || event.defaultPrevented) return;
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;

    event.preventDefault();
    const horizontalDirection = event.key === "ArrowRight" ? 1 : -1;
    const widthDirection = side === "left" ? horizontalDirection : -horizontalDirection;
    if (!open) {
      if (widthDirection > 0) setOpen(true);

      return;
    }

    const nextWidth = width + widthDirection * SIDEBAR_KEYBOARD_RESIZE_STEP;
    if (nextWidth < minWidth) {
      setOpen(false);

      return;
    }

    commitWidth(nextWidth);
  };

  return (
    <button
      data-sidebar="rail"
      data-slot="sidebar-rail"
      data-resizing={isResizing ? "true" : "false"}
      aria-label={ariaLabel ?? (resizable ? "Resize or toggle sidebar" : "Toggle Sidebar")}
      aria-orientation={resizable ? "vertical" : undefined}
      aria-valuemax={resizable ? maxWidth : undefined}
      aria-valuemin={resizable ? SIDEBAR_WIDTH_ICON_PX : undefined}
      aria-valuenow={resizable ? (open ? width : SIDEBAR_WIDTH_ICON_PX) : undefined}
      role={role ?? (resizable ? "separator" : undefined)}
      tabIndex={tabIndex ?? (resizable ? 0 : -1)}
      title={title ?? (resizable ? "Drag to resize; click to toggle" : "Toggle Sidebar")}
      className={cn(
        "absolute inset-y-0 z-20 hidden w-4 touch-none select-none outline-none group-data-[side=left]:-right-4 group-data-[side=right]:left-0 after:absolute after:inset-y-0 after:start-1/2 after:w-px after:transition-colors after:duration-150 hover:after:bg-sidebar-foreground/10 focus-visible:after:bg-sidebar-ring data-[resizing=true]:after:bg-sidebar-foreground/20 motion-reduce:after:transition-none md:flex ltr:-translate-x-1/2 rtl:-translate-x-1/2",
        "in-data-[side=left]:cursor-w-resize in-data-[side=right]:cursor-e-resize",
        "[[data-side=left][data-state=collapsed]_&]:cursor-e-resize [[data-side=right][data-state=collapsed]_&]:cursor-w-resize",
        "group-data-[collapsible=offcanvas]:translate-x-0 group-data-[collapsible=offcanvas]:after:left-full hover:group-data-[collapsible=offcanvas]:bg-sidebar",
        "[[data-side=left][data-collapsible=offcanvas]_&]:-right-2",
        "[[data-side=right][data-collapsible=offcanvas]_&]:-left-2",
        className,
      )}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onPointerCancel={handlePointerCancel}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      {...props}
    />
  );
}
