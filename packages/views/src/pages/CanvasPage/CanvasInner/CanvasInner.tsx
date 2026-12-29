import { useCallback, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { X } from "lucide-react";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { ResizeHandle } from "../../../components/ResizeHandle";
import {
  MAX_AGENT_PANEL_WIDTH,
  MIN_AGENT_PANEL_WIDTH,
  selectSelectedNode,
  useCanvasPageStore,
} from "../_store";
import { CanvasFlow } from "../CanvasFlow";
import { CanvasContextMenu } from "../CanvasContextMenu";
import { CanvasEdgeInspector } from "../CanvasEdgeInspector";
import { ConnectionMenu } from "../ConnectionMenu";
import { NodeContextMenu } from "../NodeContextMenu";
import { RunConsole } from "../RunConsole";
import { CanvasAgentControlPanel } from "../AgentControlBridge";
import { LlmContentCard } from "../LlmContentCard/LlmContentCard";
import { CanvasNodeCreationPalette } from "../CanvasNodeCreationPalette";
import { CanvasSettingsDrawer } from "../CanvasSettingsDrawer";
import { CanvasTopChrome } from "../CanvasTopChrome";
import { CanvasToolbar } from "../CanvasToolbar";
import { CanvasMiniSidebar } from "../CanvasMiniSidebar";
import { CanvasComponentPanel } from "../CanvasComponentPanel";
import { CanvasNodePropertiesPanel } from "../CanvasNodePropertiesPanel";
import { CanvasPackagedAppView } from "../CanvasPackagedApp";
import { CanvasWorkspaceSidebarOverlay } from "../CanvasWorkspaceSidebarOverlay";
import { getScreenViewportCenter, getViewportRectCenter } from "../utils/nodePosition";

const AGENT_PANEL_COLLAPSE_AT = 220;

export const CanvasInner = ({
  showCanvasMiniSidebar = true,
}: {
  onGeneratedPipeline?: (pipelineId: string) => Promise<void> | void;
  showCanvasMiniSidebar?: boolean;
}) => {
  const { t } = useTranslation();
  const store = useCanvasPageStore();
  const flowViewportRef = useRef<HTMLDivElement>(null);
  const agentPanelShellRef = useRef<HTMLDivElement>(null);
  const agentPanelResizeStartWidthRef = useRef(0);

  const contextMenu = useStore(store, (state) => state.contextMenu);
  const connectionMenu = useStore(store, (state) => state.connectionMenu);
  const nodeContextMenu = useStore(store, (state) => state.nodeContextMenu);
  const isConsoleOpen = useStore(store, (state) => state.isConsoleOpen);
  const isQuickAddOpen = useStore(store, (state) => state.isQuickAddOpen);
  const agentPanelIsOpen = useStore(store, (state) => state.agentPanel.isOpen);
  const agentPanelWidth = useStore(store, (state) => state.agentPanelWidth);
  const setAgentPanelWidth = useStore(store, (state) => state.setAgentPanelWidth);
  const toggleAgentPanel = useStore(store, (state) => state.toggleAgentPanel);
  const isPropertiesPanelOpen = useStore(store, (state) => state.isPropertiesPanelOpen);
  const canvasViewMode = useStore(store, (state) => state.canvasViewMode);
  const selectedNode = useStore(store, selectSelectedNode);
  const showPropertiesPanel = isPropertiesPanelOpen && !!selectedNode;

  const getFlowViewportScreenCenter = useCallback(() => {
    const rect = flowViewportRef.current?.getBoundingClientRect();

    return rect ? getViewportRectCenter(rect) : getScreenViewportCenter();
  }, []);

  const handleAgentPanelDelta = useCallback(
    (delta: number) => {
      const nextWidth = agentPanelResizeStartWidthRef.current + delta;
      if (nextWidth < AGENT_PANEL_COLLAPSE_AT) {
        toggleAgentPanel();

        return;
      }
      setAgentPanelWidth(nextWidth);
    },
    [setAgentPanelWidth, toggleAgentPanel],
  );
  const handleToggleAgentPanel = toggleAgentPanel;
  const handleAgentPanelDragStart = () => {
    const renderedWidth = agentPanelShellRef.current?.getBoundingClientRect().width ?? 0;
    agentPanelResizeStartWidthRef.current = renderedWidth || agentPanelWidth;
  };

  return (
    <div
      className="canvas-container relative flex h-full min-h-0 w-full overflow-hidden bg-background"
      data-testid="canvas-langflow-shell"
    >
      {showCanvasMiniSidebar && <CanvasMiniSidebar />}

      <div className="relative flex min-h-0 min-w-0 flex-1 flex-col overflow-hidden">
        <CanvasTopChrome />

        <div className="relative flex min-h-0 flex-1 overflow-hidden">
          {canvasViewMode === "app" ? (
            <CanvasPackagedAppView />
          ) : (
            <>
              <CanvasComponentPanel getCreateNodeScreenPosition={getFlowViewportScreenCenter} />

              <main className="relative min-w-0 flex-1 overflow-hidden">
                {showPropertiesPanel && <CanvasNodePropertiesPanel />}
                <CanvasToolbar />
                <CanvasFlow viewportRef={flowViewportRef} />

                {isQuickAddOpen && (
                  <CanvasNodeCreationPalette
                    getCreateNodeScreenPosition={getFlowViewportScreenCenter}
                  />
                )}

                {contextMenu && <CanvasContextMenu />}

                {connectionMenu && <ConnectionMenu />}

                <CanvasEdgeInspector />

                {nodeContextMenu && <NodeContextMenu />}

                <LlmContentCard />

                <RunConsole visible={isConsoleOpen} />
              </main>
            </>
          )}

          {agentPanelIsOpen ? (
            <div
              className={cn(
                "absolute inset-y-0 right-0 z-30 flex justify-end min-[768px]:static min-[768px]:z-auto min-[768px]:h-full min-[768px]:w-auto min-[768px]:shrink-0 min-[768px]:self-stretch",
                "max-[767px]:w-[min(100%,300px)]",
              )}
              data-testid="canvas-agent-panel-region-wrapper"
            >
              <div
                className="flex w-px shrink-0 justify-center min-[768px]:h-full"
                data-testid="canvas-agent-panel-resize-gutter"
              >
                <ResizeHandle
                  ariaLabel={t("canvas.agentPanel.resize")}
                  line={false}
                  max={MAX_AGENT_PANEL_WIDTH}
                  min={MIN_AGENT_PANEL_WIDTH}
                  side="right"
                  value={agentPanelWidth}
                  onCollapse={handleToggleAgentPanel}
                  onDelta={handleAgentPanelDelta}
                  onDragStart={handleAgentPanelDragStart}
                />
              </div>
              <div
                className="min-h-0 min-w-0 flex-1 overflow-hidden min-[768px]:h-full min-[768px]:flex-none min-[768px]:shrink-0"
                data-testid="canvas-agent-panel-region"
              >
                <div
                  ref={agentPanelShellRef}
                  className="relative h-full min-h-0 min-w-0 w-full overflow-hidden border-l border-border bg-surface max-[767px]:!w-full"
                  data-testid="canvas-agent-panel-shell"
                  style={{ width: `${agentPanelWidth}px`, maxWidth: "100%" }}
                >
                  <Button
                    aria-label={t("canvas.agentPanel.close")}
                    className="absolute right-2 top-2 z-10 size-7 text-muted-foreground hover:text-foreground"
                    data-testid="canvas-agent-panel-close"
                    size="icon"
                    variant="ghost"
                    onClick={handleToggleAgentPanel}
                  >
                    <X className="size-3.5" />
                  </Button>
                  <CanvasAgentControlPanel />
                </div>
              </div>
            </div>
          ) : null}
        </div>
      </div>

      <CanvasSettingsDrawer />
      <CanvasWorkspaceSidebarOverlay />
    </div>
  );
};
