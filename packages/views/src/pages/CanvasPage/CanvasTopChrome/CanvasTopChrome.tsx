import { Input } from "@repo/ui/input";
import {
  AppWindow,
  Bot,
  Boxes,
  Loader2,
  Play,
  Save,
  Settings2,
  Square,
  SquareTerminal,
  Workflow,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import { useState } from "react";
import { useStore } from "zustand";
import { cn } from "@repo/ui/lib/utils";
import { Button } from "@repo/ui/button";
import {
  AgentExecutionPicker,
  useAgentExecutionChoice,
} from "../../../components/AgentExecutionPicker";
import { useCanvasPageStore } from "../_store";
import { CanvasStatusBar } from "../CanvasStatusBar";
import { useCanvasWorkspacePersistence } from "../useCanvasWorkspacePersistence";

export const CanvasTopChrome = () => {
  const { t } = useTranslation();
  const store = useCanvasPageStore();
  const pipelineId = useStore(store, (state) => state.pipelineId);
  const pipelineName = useStore(store, (state) => state.pipelineName);
  const nodes = useStore(store, (state) => state.nodes);
  const isRunning = useStore(store, (state) => state.isRunning);
  const isTestRunning = useStore(store, (state) => state.isTestRunning);
  const isSidebarOpen = useStore(store, (state) => state.isSidebarOpen);
  const canvasViewMode = useStore(store, (state) => state.canvasViewMode);
  const setCanvasViewMode = useStore(store, (state) => state.setCanvasViewMode);
  const agentPanelIsOpen = useStore(store, (state) => state.agentPanel.isOpen);
  const handleToggleSidebar = useStore(store, (state) => state.handleToggleSidebar);
  const handleSidebarPanelChange = useStore(store, (state) => state.handleSidebarPanelChange);
  const handleOpenCanvasSettings = useStore(store, (state) => state.openCanvasSettings);
  const handlePipelineNameChange = useStore(store, (state) => state.handlePipelineNameChange);
  const handleRunTest = useStore(store, (state) => state.handleRunTest);
  const handleCancelRun = useStore(store, (state) => state.handleCancelRun);
  const activeJobId = useStore(store, (state) => state.activeJobId);
  const executionSubmission = useStore(store, (state) => state.executionSubmission);
  const executionJob = useStore(store, (state) => state.executionJob);
  const executionError = useStore(store, (state) => state.executionError);
  const toggleConsole = useStore(store, (state) => state.toggleConsole);
  const [isCancelling, setIsCancelling] = useState(false);
  const handleToggleAgentPanel = useStore(store, (state) => state.toggleAgentPanel);
  const {
    catalog,
    choice: executionChoice,
    explicitOverrides,
    isLoading: isExecutionChoiceLoading,
    persistChoice: handlePersistChoice,
    selectRuntime: handleSelectRuntime,
  } = useAgentExecutionChoice({ scope: "run", runScopeId: pipelineId });
  const { handleSave: handleSaveCanvas, isPending: isSavePending } =
    useCanvasWorkspacePersistence();

  const isComponentsOpen = isSidebarOpen;
  const componentsToggleLabel = isComponentsOpen
    ? t("canvas.operationsPanel.collapse")
    : t("canvas.operationsPanel.expand");
  const consoleLabel = t(
    executionSubmission.request || executionError || isRunning
      ? "canvas.runDetails"
      : "canvas.runConsole.history",
  );
  const requestPending =
    ["submitting", "uncertain", "awaiting_approval"].includes(executionSubmission.phase) ||
    (executionSubmission.phase === "accepted" && !executionJob);
  const isRunPending = isRunning || isTestRunning || requestPending;
  const canRun = Boolean((pipelineId || nodes.length > 0) && !isRunPending);
  const canStop = Boolean(activeJobId && isTestRunning && !isCancelling);
  const pipelineTitleLabel = t("canvas.pipelineTitle", { defaultValue: "Pipeline name" });
  const saveLabel = t("canvas.floatingMenu.save", { defaultValue: "Save" });
  const settingsLabel = t("canvas.settingsDrawer.menuLabel", { defaultValue: "Settings" });
  const runLabel = t("canvas.run", { defaultValue: "Run" });
  const runningLabel =
    executionSubmission.phase === "awaiting_approval"
      ? t("canvas.awaitingApproval")
      : executionSubmission.phase === "uncertain"
        ? t("canvas.checkingSubmission")
        : t("canvas.running", { defaultValue: "Running" });
  const stopLabel = t("canvas.stopRun", { defaultValue: "Stop run" });
  const stoppingLabel = t("canvas.stoppingRun", { defaultValue: "Stopping" });
  const agentLabel = t("canvas.agent", { defaultValue: "Agent" });

  const handleSwitchToCanvasMode = () => setCanvasViewMode("canvas");
  const handleSwitchToAppMode = () => setCanvasViewMode("app");

  const handleComponentsToggle = () => {
    if (isComponentsOpen) {
      handleToggleSidebar();

      return;
    }
    handleSidebarPanelChange("components");
    if (!isSidebarOpen) {
      handleToggleSidebar();
    }
  };
  const revealConsole = () => {
    if (agentPanelIsOpen && globalThis.matchMedia?.("(max-width: 960px)").matches) {
      handleToggleAgentPanel();
    }
  };
  const handleToggleConsole = () => {
    revealConsole();
    toggleConsole();
  };
  const handleRunClick = () => {
    revealConsole();
    if (!isTestRunning) {
      void handleRunTest(explicitOverrides ?? executionChoice);

      return;
    }
    setIsCancelling(true);
    void handleCancelRun().then(() => setIsCancelling(false));
  };

  return (
    <header
      className="flex h-[38px] shrink-0 items-center justify-between gap-2 border-b border-border/70 bg-background px-3 max-[480px]:gap-1 max-[480px]:px-2"
      data-slot="page-top-bar"
      data-tauri-drag-region=""
      data-testid="canvas-top-chrome"
    >
      <div className="flex min-w-0 items-center gap-1.5 max-[480px]:gap-1">
        {canvasViewMode === "canvas" ? (
          <Button
            aria-label={componentsToggleLabel}
            aria-pressed={isComponentsOpen}
            className={cn(
              "h-7 gap-1.5 rounded-lg px-2 text-xs",
              isComponentsOpen
                ? "bg-surface-2 text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
            data-testid="canvas-component-panel-toggle"
            size="sm"
            type="button"
            variant="ghost"
            onClick={handleComponentsToggle}
          >
            <Boxes className="size-3.5" />
            <span className="max-[640px]:sr-only">{t("nav.items.components")}</span>
          </Button>
        ) : null}

        <div
          className="inline-flex h-7 shrink-0 items-center rounded-lg border border-border bg-background p-0.5"
          data-testid="canvas-view-mode-toggle"
          role="group"
        >
          <Button
            aria-pressed={canvasViewMode === "canvas"}
            className={cn(
              "h-6 gap-1 rounded-md px-2 text-[11px]",
              canvasViewMode === "canvas"
                ? "bg-surface-2 font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
            data-testid="canvas-view-mode-canvas"
            size="sm"
            type="button"
            variant="ghost"
            onClick={handleSwitchToCanvasMode}
          >
            <Workflow className="size-3" />
            <span>画布</span>
          </Button>
          <Button
            aria-pressed={canvasViewMode === "app"}
            className={cn(
              "h-6 gap-1 rounded-md px-2 text-[11px]",
              canvasViewMode === "app"
                ? "bg-surface-2 font-medium text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
            data-testid="canvas-view-mode-app"
            size="sm"
            type="button"
            variant="ghost"
            onClick={handleSwitchToAppMode}
          >
            <AppWindow className="size-3" />
            <span>应用</span>
          </Button>
        </div>

        <div aria-hidden="true" className="h-4 w-px shrink-0 bg-border" />

        <div
          className="min-w-0 max-w-64 flex-1 max-[480px]:max-w-[7.5rem]"
          data-testid="canvas-title-desktop"
        >
          <div className="flex min-w-0 items-center gap-1" data-testid="canvas-top-left-pill">
            <Workflow className="size-3.5 shrink-0 text-muted-foreground" />
            <Input
              unstyled
              aria-label={pipelineTitleLabel}
              className="h-7 min-w-0 flex-1 truncate rounded-md bg-transparent px-1.5 text-xs font-semibold text-foreground outline-none transition-colors placeholder:text-muted-foreground hover:bg-surface-2/70 focus:bg-surface-2/80 focus:ring-1 focus:ring-border-strong max-[480px]:w-16"
              name="pipelineName"
              placeholder={t("canvas.pipelineTitlePlaceholder", { defaultValue: "Pipeline name" })}
              value={pipelineName}
              onChange={handlePipelineNameChange}
            />
            <div className="flex shrink-0 items-center gap-0.5">
              <Button
                aria-label={saveLabel}
                className="size-7 rounded-md p-0 text-muted-foreground hover:text-foreground disabled:opacity-60"
                data-testid="canvas-v2-save"
                disabled={isSavePending}
                size="icon-sm"
                title={saveLabel}
                type="button"
                variant="ghost"
                onClick={handleSaveCanvas}
              >
                <Save className="size-3.5" />
              </Button>
              <Button
                aria-label={settingsLabel}
                className="size-7 rounded-md p-0 text-muted-foreground hover:text-foreground"
                data-testid="canvas-v2-settings"
                size="icon-sm"
                title={settingsLabel}
                type="button"
                variant="ghost"
                onClick={handleOpenCanvasSettings}
              >
                <Settings2 className="size-3.5" />
              </Button>
            </div>
          </div>
        </div>
      </div>

      <div className="flex shrink-0 items-center gap-1.5 max-[480px]:gap-1">
        {(pipelineId || executionSubmission.request || executionError) && (
          <Button
            aria-label={consoleLabel}
            className="size-7 rounded-md text-muted-foreground hover:text-foreground"
            data-testid="canvas-execution-console-toggle"
            size="icon-sm"
            title={consoleLabel}
            variant="ghost"
            onClick={handleToggleConsole}
          >
            <SquareTerminal className="size-3.5" />
          </Button>
        )}
        <CanvasStatusBar />
        <div data-testid="canvas-v2-execution-picker">
          <AgentExecutionPicker
            catalog={catalog}
            choice={executionChoice}
            disabled={isRunPending}
            isLoading={isExecutionChoiceLoading}
            triggerVariant="button"
            onChange={handlePersistChoice}
            onRuntimeChange={handleSelectRuntime}
          />
        </div>
        <Button
          aria-label={
            isCancelling
              ? stoppingLabel
              : isTestRunning
                ? stopLabel
                : isRunPending
                  ? runningLabel
                  : runLabel
          }
          className={cn(
            "h-7 gap-1.5 rounded-lg px-3 text-xs font-medium disabled:opacity-60 max-[480px]:px-2",
            canRun || canStop
              ? isTestRunning
                ? "bg-destructive text-destructive-foreground hover:opacity-90"
                : "bg-foreground text-background hover:opacity-90"
              : "cursor-not-allowed bg-surface-2 text-muted-foreground ring-1 ring-border",
          )}
          data-testid="canvas-v2-run"
          disabled={isTestRunning ? !canStop : !canRun}
          size="sm"
          type="button"
          onClick={handleRunClick}
        >
          {isCancelling || (isRunPending && !isTestRunning) ? (
            <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
          ) : isTestRunning ? (
            <Square className="size-3 fill-current" />
          ) : (
            <Play className="size-3 fill-current" />
          )}
          <span className="max-[480px]:sr-only">
            {isCancelling
              ? stoppingLabel
              : isTestRunning
                ? stopLabel
                : isRunPending
                  ? runningLabel
                  : runLabel}
          </span>
        </Button>
        <Button
          aria-label={agentLabel}
          aria-pressed={agentPanelIsOpen}
          className={cn(
            "h-7 gap-1.5 rounded-lg border px-2.5 text-xs transition-colors max-[480px]:px-2",
            agentPanelIsOpen
              ? "border-foreground/20 bg-foreground text-background hover:bg-foreground/90 hover:text-background"
              : "border-border bg-background text-muted-foreground hover:bg-surface-2 hover:text-foreground",
          )}
          data-testid="canvas-v2-agent-reopen"
          size="sm"
          type="button"
          variant="ghost"
          onClick={handleToggleAgentPanel}
        >
          <Bot className="size-3.5" />
          <span className="max-[480px]:sr-only">{agentLabel}</span>
        </Button>
      </div>
    </header>
  );
};
