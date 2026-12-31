import { useEffect, useRef, useState } from "react";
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

const clampDrawerWidth = (value: number): number =>
  Math.max(MIN_DRAWER_WIDTH, Math.min(MAX_DRAWER_WIDTH, Math.round(value)));

const loadStoredDrawerWidth = (): number => {
  const raw = browserStorage.getItem(DRAWER_WIDTH_STORAGE_KEY);
  if (!raw) return DEFAULT_DRAWER_WIDTH;
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) return DEFAULT_DRAWER_WIDTH;

  return clampDrawerWidth(parsed);
};

export const GlobalAgentDrawerContent = () => {
  const { t } = useTranslation();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const capabilities = useAgentControl((state) => state.capabilities);
  const drawerOpen = useAgentControl((state) => state.isDrawerOpen);
  const bootstrap = useAgentControl((state) => state.bootstrap);
  const setDrawerOpen = useAgentControl((state) => state.setDrawerOpen);
  const [drawerWidth, setDrawerWidth] = useState<number>(loadStoredDrawerWidth);
  const dragStartWidthRef = useRef(drawerWidth);

  useEffect(() => {
    if (!drawerOpen) return;
    void bootstrap(true);
  }, [bootstrap, drawerOpen]);

  if (!capabilities?.enabled || pathname === "/canvas" || !drawerOpen) {
    return null;
  }

  const handleClose = () => {
    setDrawerOpen(false);
  };

  const handleResizeStart = () => {
    dragStartWidthRef.current = drawerWidth;
  };

  const handleResizeDelta = (delta: number) => {
    const nextWidth = clampDrawerWidth(dragStartWidthRef.current + delta);
    setDrawerWidth(nextWidth);
    browserStorage.setItem(DRAWER_WIDTH_STORAGE_KEY, String(nextWidth));
  };

  return (
    <div
      className={cn(
        "absolute inset-y-0 right-0 z-30 flex justify-end min-[768px]:static min-[768px]:z-auto min-[768px]:h-full min-[768px]:w-auto min-[768px]:shrink-0 min-[768px]:self-stretch",
        "max-[767px]:w-[min(100%,380px)] max-[767px]:shadow-lg",
      )}
      data-slot="global-agent-drawer-region"
      data-testid="global-agent-drawer-region"
    >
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
          onDragStart={handleResizeStart}
        />
      </div>
      <aside
        aria-label={t("agentControl.surface.title")}
        className="relative h-full min-h-0 min-w-0 flex-1 overflow-hidden border-l border-border bg-[#eff1f5] dark:bg-[#12151c] min-[768px]:flex-none min-[768px]:shrink-0 max-[767px]:!w-full"
        data-slot="global-agent-drawer"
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
  );
};
