import { useTranslation } from "react-i18next";
import { useEffect } from "react";
import { Button } from "@repo/ui/button";
import type { PipelineDefinition } from "@repo/schemas";
import { ExecutionRequestCard } from "../../components/ExecutionRequest/ExecutionRequestCard";
import { useOptionalAgentControlStore } from "../../components/GlobalAgentControl";
import { CanvasAgentControlPanel } from "./AgentControlBridge";
import { CanvasPublishedGraph } from "./CanvasPublishedGraph";
import { CanvasPublishedInputs } from "./CanvasPublishedInputs";
import { usePublishedPipelineRun } from "./usePublishedPipelineRun";

export const CanvasPublishedPipelineContent = ({
  pipeline,
  onReload,
}: {
  pipeline: PipelineDefinition;
  onReload?: () => void;
}) => {
  const { t } = useTranslation();

  const run = usePublishedPipelineRun(pipeline);
  const agentStore = useOptionalAgentControlStore();
  useEffect(() => {
    if (!agentStore) return;
    agentStore.getState().registerCanvasSurface(null);
    agentStore.getState().setCanvasSurfaceOpen(true);
    agentStore.getState().updateContext({
      pipelineId: pipeline.id,
      selectedNodeIds: [],
      selectedResources: [{ type: "pipeline", id: pipeline.id, label: pipeline.name }],
    });

    return () => {
      agentStore.getState().setCanvasSurfaceOpen(false);
      agentStore
        .getState()
        .updateContext({ pipelineId: null, selectedNodeIds: [], selectedResources: [] });
    };
  }, [agentStore, pipeline.id, pipeline.name]);
  const request = run.state.submission.request;

  const handleSubmit = () => void run.submit();
  const handleDraftsChange = run.setDrafts;
  const handleBusyChange = run.setInputBusy;
  const handleReload = onReload;
  const handleReceipt = run.onReceipt;
  const handleJob = run.onJob;
  const handleReset = run.reset;

  return (
    <div
      className="flex h-full min-h-0 flex-col gap-3 overflow-y-auto bg-background p-3 min-[1181px]:flex-row min-[1181px]:overflow-hidden"
      data-testid="canvas-published-pipeline"
    >
      <main className="min-w-0 flex-1 space-y-4 min-[1181px]:overflow-y-auto min-[1181px]:pr-1">
        <header className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-surface px-4 py-3">
          <div className="min-w-0">
            <h1 className="break-words text-lg font-semibold">{pipeline.name}</h1>
            <p className="text-sm text-muted-foreground">
              {t("executionUi.publishedRevision")} {pipeline.revision} {t("executionUi.readOnly")}
            </p>
          </div>
          <Button disabled={run.locked} onClick={handleSubmit}>
            {run.state.pendingAction ??
              (request ? t("executionUi.runRequestSubmitted") : t("executionUi.runThisRevision"))}
          </Button>
        </header>
        <p className="text-sm text-muted-foreground">
          {t("executionUi.thereIsNoEditableDraftYouCan")}
        </p>
        {pipeline.description && (
          <p className="whitespace-pre-wrap text-sm">{pipeline.description}</p>
        )}
        <CanvasPublishedGraph pipeline={pipeline} />
        <section className="space-y-3 rounded-2xl border border-border bg-surface p-4">
          <h2 className="font-semibold">{t("executionUi.publishedInputs")}</h2>
          <CanvasPublishedInputs
            disabled={run.locked}
            drafts={run.drafts}
            ports={pipeline.graph.inputs}
            onBusyChange={handleBusyChange}
            onChange={handleDraftsChange}
          />
        </section>
        <section className="space-y-2 rounded-2xl border border-border bg-surface p-4">
          <h2 className="font-semibold">{t("executionUi.publishedOutputs")}</h2>
          {pipeline.graph.outputs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              {t("executionUi.noPipelineOutputsDeclared")}
            </p>
          ) : (
            pipeline.graph.outputs.map((output) => (
              <p key={output.port.id} className="break-all text-sm">
                {output.port.id} · {output.port.valueType} · {output.port.cardinality} ←{" "}
                {output.source.nodeId}/{output.source.portId}
              </p>
            ))
          )}
        </section>
        {run.state.error && (
          <p
            className="rounded-xl border border-destructive/30 p-3 text-sm text-destructive"
            role="alert"
          >
            {run.state.error}
          </p>
        )}
        {request && (
          <section aria-label={t("executionUi.currentRunRequest")} className="space-y-3">
            <p className="text-sm text-muted-foreground">
              {t("executionUi.thisRequestUsesRevision")} {request.expectedRevision}
              {t("executionUi.checkTheOriginalRequestForTheResult")}
            </p>
            {run.state.submission.phase === "submitting" ? (
              <p role="status">{t("executionUi.submittingRunRequest")}</p>
            ) : run.state.submission.phase === "invalid" && !run.state.submission.receipt ? (
              <div className="space-y-2">
                <p role="status">
                  {t("executionUi.requestDeclinedReloadThePublishedDefinitionAnd")}
                </p>
                {onReload && (
                  <Button variant="outline" onClick={handleReload}>
                    {t("executionUi.reloadPublishedDefinition")}
                  </Button>
                )}
              </div>
            ) : (
              <ExecutionRequestCard
                requestId={request.requestId}
                onJob={handleJob}
                onReceipt={handleReceipt}
              />
            )}
            {run.canReset && (
              <Button variant="outline" onClick={handleReset}>
                {t("executionUi.runThisRevisionAgain")}
              </Button>
            )}
          </section>
        )}
      </main>
      <aside
        aria-label="AgentBar"
        className="h-96 shrink-0 overflow-hidden rounded-2xl border border-border-strong bg-surface shadow-raised min-[1181px]:h-full min-[1181px]:w-[344px]"
      >
        <CanvasAgentControlPanel />
      </aside>
    </div>
  );
};
