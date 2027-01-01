import "./global-agent-panel.css";
import { type CSSProperties, useEffect, useRef, useState } from "react";
import { useRouterState } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { X } from "lucide-react";
import { Button } from "@repo/ui/button";
import { browserStorage } from "@repo/ui/lib/browserStorage";
import { cn } from "@repo/ui/lib/utils";
import { ResizeHandle } from "../ResizeHandle";
import { useAgentControl } from "./GlobalAgentControlProvider";
import { GlobalAgentPanel } from "./GlobalAgentPanel";

const DRAWER_WIDTH_STORAGE_KEY = "ordine.agentDrawer.width";
const DEFAULT_DRAWER_WIDTH = 380;
const MIN_DRAWER_WIDTH = 300;
const MAX_DRAWER_WIDTH = 640;
const DRAWER_CLOSE_DURATION_MS = 240;

const clampDrawerWidth = (value: number): number =>
  Math.max(MIN_DRAWER_WIDTH, Math.min(MAX_DRAWER_WIDTH, Math.round(value)));

const loadStoredDrawerWidth = (): number => {
  const raw = browserStorage.getItem(DRAWER_WIDTH_STORAGE_KEY);
  if (!raw) return DEFAULT_DRAWER_WIDTH;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return DEFAULT_DRAWER_WIDTH;

  return clampDrawerWidth(parsed);
};

const prefersReducedMotion = (): boolean =>
  typeof globalThis.matchMedia === "function" &&
  globalThis.matchMedia("(prefers-reduced-motion: reduce)").matches;

export const GlobalAgentDrawerContent = () => {
  const { t } = useTranslation();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const capabilities = useAgentControl((state) => state.capabilities);
  const drawerOpen = useAgentControl((state) => state.isDrawerOpen);
  const bootstrap = useAgentControl((state) => state.bootstrap);
  const setDrawerOpen = useAgentControl((state) => state.setDrawerOpen);
  const [drawerWidth, setDrawerWidth] = useState<number>(loadStoredDrawerWidth);
  const [isResizing, setIsResizing] = useState(false);
  const dragStartWidthRef = useRef(drawerWidth);

  const isAllowed = capabilities?.enabled !== false && pathname !== "/canvas";
  const shouldShow = isAllowed && drawerOpen;
  const [isMounted, setIsMounted] = useState(shouldShow);
  const [isExpanded, setIsExpanded] = useState(shouldShow);

  useEffect(() => {
    if (!drawerOpen) return;
    void bootstrap(true);
  }, [bootstrap, drawerOpen]);

  useEffect(() => {
    if (!isAllowed) {
      setIsExpanded(false);
      setIsMounted(false);

      return;
    }

    if (shouldShow) {
      setIsMounted(true);
      if (prefersReducedMotion()) {
        setIsExpanded(true);

        return;
      }
      const frames = { inner: 0 };
      const outerFrame = globalThis.requestAnimationFrame(() => {
        frames.inner = globalThis.requestAnimationFrame(() => {
          setIsExpanded(true);
        });
      });

      return () => {
        globalThis.cancelAnimationFrame(outerFrame);
        if (frames.inner) globalThis.cancelAnimationFrame(frames.inner);
      };
    }

    setIsExpanded(false);
    if (prefersReducedMotion()) {
      setIsMounted(false);

      return;
    }
    const timer = globalThis.setTimeout(() => {
      setIsMounted(false);
    }, DRAWER_CLOSE_DURATION_MS);

    return () => {
      globalThis.clearTimeout(timer);
    };
  }, [isAllowed, shouldShow]);

  if (!isAllowed || !isMounted) {
    return null;
  }

  const handleClose = () => {
    setDrawerOpen(false);
  };

  const handleResizeStart = () => {
    dragStartWidthRef.current = drawerWidth;
    setIsResizing(true);
  };

  const handleResizeEnd = () => {
    setIsResizing(false);
  };

  const handleResizeDelta = (delta: number) => {
    const nextWidth = clampDrawerWidth(dragStartWidthRef.current + delta);
    setDrawerWidth(nextWidth);
    browserStorage.setItem(DRAWER_WIDTH_STORAGE_KEY, String(nextWidth));
  };

  const drawerState = isExpanded ? "open" : "closed";
  const regionStyle = {
    "--agent-drawer-width": `${drawerWidth + 1}px`,
  } as CSSProperties;

  return (
    <div
      className={cn(
        "ordine-agent-drawer-region absolute inset-y-0 right-0 z-30 flex justify-end overflow-hidden min-[768px]:static min-[768px]:z-auto min-[768px]:h-full min-[768px]:shrink-0 min-[768px]:justify-start min-[768px]:self-stretch",
        "max-[767px]:w-[min(100%,380px)]",
      )}
      data-resizing={isResizing ? "true" : "false"}
      data-slot="global-agent-drawer-region"
      data-state={drawerState}
      data-testid="global-agent-drawer-region"
      style={regionStyle}
    >
      <div className="ordine-agent-drawer-track flex h-full w-full shrink-0 justify-end min-[768px]:w-auto max-[767px]:shadow-lg">
        <div
          className="flex w-px shrink-0 justify-center min-[768px]:h-full"
          data-testid="global-agent-drawer-resize-gutter"
        >
          <ResizeHandle
            ariaLabel={t("canvas.agentPanel.resize")}
            line={false}
            max={MAX_DRAWER_WIDTH}
            min={MIN_DRAWER_WIDTH}
            side="right"
            value={drawerWidth}
            onCollapse={handleClose}
            onDelta={handleResizeDelta}
            onDragEnd={handleResizeEnd}
            onDragStart={handleResizeStart}
          />
        </div>
        <aside
          aria-label={t("agentControl.surface.title")}
          className="relative h-full min-h-0 min-w-0 flex-1 overflow-hidden border-l border-border bg-[#eff1f5] dark:bg-[#12151c] min-[768px]:flex-none min-[768px]:shrink-0 max-[767px]:!w-full"
          data-slot="global-agent-drawer"
          data-state={drawerState}
          data-testid="global-agent-drawer-shell"
          style={{ width: `${drawerWidth}px`, maxWidth: "100%" }}
        >
          <Button
            aria-label="Close"
            className="absolute top-2 right-2 z-20 size-7 text-muted-foreground hover:bg-foreground/8 hover:text-foreground"
            data-testid="agent-drawer-close"
            size="icon"
            type="button"
            variant="ghost"
            onClick={handleClose}
          >
            <X className="size-3.5" />
          </Button>
          <GlobalAgentPanel />
        </aside>
      </div>
    </div>
  );
};
