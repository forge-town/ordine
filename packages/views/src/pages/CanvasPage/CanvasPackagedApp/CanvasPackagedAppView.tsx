import { useMemo, useState } from "react";
import { AppWindow, SlidersHorizontal } from "lucide-react";
import { useStore } from "zustand";
import type { PipelineAppConfig } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { useCanvasPageStore } from "../_store";
import { useCanvasWorkspacePersistence } from "../useCanvasWorkspacePersistence";
import { deriveDefaultAppConfig, parsePipelineAppConfig } from "../utils/pipelineAppConfig";
import { PackagedAppConfigurator } from "./PackagedAppConfigurator";
import { PackagedAppRunner } from "./PackagedAppRunner";

export const CanvasPackagedAppView = () => {
  const store = useCanvasPageStore();
  const pipelineName = useStore(store, (s) => s.pipelineName);
  const pipelineSharedContext = useStore(store, (s) => s.pipelineSharedContext);
  const nodes = useStore(store, (s) => s.nodes);
  const setPipelineAppConfig = useStore(store, (s) => s.setPipelineAppConfig);
  const { handleSave, isPending: isSaving } = useCanvasWorkspacePersistence();

  const parsed = useMemo(
    () => parsePipelineAppConfig(pipelineSharedContext),
    [pipelineSharedContext],
  );
  const resolvedConfig = useMemo<PipelineAppConfig>(
    () =>
      parsed.appConfig ??
      deriveDefaultAppConfig({
        pipelineName,
        nodes,
      }),
    [nodes, parsed.appConfig, pipelineName],
  );

  const [subMode, setSubMode] = useState<"use" | "configure">(
    parsed.appConfig?.enabled ? "use" : "configure",
  );

  const handleConfigChange = (next: PipelineAppConfig) => {
    setPipelineAppConfig(next);
  };

  const handleSyncFromCanvas = () => {
    const synced = deriveDefaultAppConfig({
      pipelineName,
      nodes,
      existing: {
        ...resolvedConfig,
        entries: [],
      },
    });
    setPipelineAppConfig({ ...synced, enabled: resolvedConfig.enabled });
  };

  const handleShowUseMode = () => setSubMode("use");
  const handleShowConfigureMode = () => setSubMode("configure");

  const handleSaveConfig = () => {
    setPipelineAppConfig(resolvedConfig);
    handleSave();
  };

  return (
    <div
      className="flex min-h-0 flex-1 flex-col overflow-hidden bg-background"
      data-testid="canvas-packaged-app-view"
    >
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border bg-surface px-4">
        <div className="inline-flex items-center gap-1" role="tablist">
          <Button
            aria-selected={subMode === "use"}
            className={cn(
              "h-7 gap-1.5 rounded-md px-2.5 text-xs",
              subMode === "use"
                ? "bg-surface-2 font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
            data-testid="packaged-app-tab-use"
            role="tab"
            size="sm"
            type="button"
            variant="ghost"
            onClick={handleShowUseMode}
          >
            <AppWindow className="size-3.5" />
            <span>使用视图</span>
          </Button>
          <Button
            aria-selected={subMode === "configure"}
            className={cn(
              "h-7 gap-1.5 rounded-md px-2.5 text-xs",
              subMode === "configure"
                ? "bg-surface-2 font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
            data-testid="packaged-app-tab-configure"
            role="tab"
            size="sm"
            type="button"
            variant="ghost"
            onClick={handleShowConfigureMode}
          >
            <SlidersHorizontal className="size-3.5" />
            <span>封装配置</span>
          </Button>
        </div>

        <span className="text-[11px] text-muted-foreground">
          {resolvedConfig.enabled ? "已封装为独立应用入口" : "草稿态 · 保存并开启封装后对外可用"}
        </span>
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto">
        {subMode === "use" ? (
          <PackagedAppRunner config={resolvedConfig} onOpenConfigure={handleShowConfigureMode} />
        ) : (
          <PackagedAppConfigurator
            config={resolvedConfig}
            isSaving={isSaving}
            nodes={nodes}
            onChange={handleConfigChange}
            onSave={handleSaveConfig}
            onSyncFromCanvas={handleSyncFromCanvas}
          />
        )}
      </div>
    </div>
  );
};
