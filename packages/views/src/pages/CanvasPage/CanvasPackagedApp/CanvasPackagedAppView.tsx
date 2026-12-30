import { useMemo, useState } from "react";
import { AppWindow, SlidersHorizontal } from "lucide-react";
import { useStore } from "zustand";
import type { PipelineAppConfig } from "@repo/schemas";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/tabs";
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

  const handleSubModeChange = (next: string | null) => {
    if (next === "use" || next === "configure") setSubMode(next);
  };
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
      <div className="flex h-11 shrink-0 items-center justify-between border-b border-border bg-surface px-4">
        <Tabs value={subMode} onValueChange={handleSubModeChange}>
          <TabsList>
            <TabsTrigger data-testid="packaged-app-tab-use" value="use">
              <AppWindow className="size-3.5" />
              <span>使用视图</span>
            </TabsTrigger>
            <TabsTrigger data-testid="packaged-app-tab-configure" value="configure">
              <SlidersHorizontal className="size-3.5" />
              <span>封装配置</span>
            </TabsTrigger>
          </TabsList>
        </Tabs>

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
