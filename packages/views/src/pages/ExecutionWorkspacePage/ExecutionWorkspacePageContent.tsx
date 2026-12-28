import { useTranslation } from "react-i18next";
import { useWorkspaceData } from "./useWorkspaceData";
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
import { PipelineWorkspace } from "./PipelineWorkspace";
import { OperationEditor } from "./OperationEditor";
import { RunPanel } from "./RunPanel";
export const ExecutionWorkspacePageContent = () => {
  const { t } = useTranslation();

  const { state, store, readiness, busy } = useWorkspaceData();
  const handleRetry: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    void readiness.query.refetch();
  const handleDismissError: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    store.getState().patch({ error: null });

  return (
    <main className="flex h-full min-h-0 min-w-0 flex-col bg-background text-foreground">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-4 sm:px-7">
        <div>
          <h1 className="text-xl font-semibold">{t("executionUi.executionWorkspace")}</h1>
          <p className="text-sm text-muted-foreground">
            {t("executionUi.defineAPipelineReviewARunAnd")}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">
            {readiness.query.isLoading
              ? t("executionUi.connecting")
              : readiness.result?.status === "ready"
                ? t("executionUi.v2Ready", { mode: readiness.result.mode })
                : t("executionUi.serviceUnavailable")}
          </span>
          <Button size="sm" variant="ghost" onClick={handleRetry}>
            {t("executionUi.checkConnection")}
          </Button>
        </div>
        <nav aria-label={t("executionUi.executionWorkspaceSections")} className="flex w-full gap-2">
          {[
            { id: "pipeline", label: t("executionUi.pipelineAndCanvas") },
            { id: "operations", label: "Operations" },
            { id: "run", label: t("executionUi.runsAndDelivery") },
          ].map((tab) => {
            const handleTabChange: NonNullable<
              React.ComponentProps<typeof Button>["onClick"]
            > = () => store.getState().patch({ tab: tab.id as typeof state.tab });

            return (
              <Button
                key={tab.id}
                size="sm"
                variant={state.tab === tab.id ? "secondary" : "ghost"}
                onClick={handleTabChange}
              >
                {tab.label}
              </Button>
            );
          })}
        </nav>
      </header>
      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
        {readiness.query.error && (
          <Card className="p-4" variant="surface">
            <p className="text-sm text-destructive" role="alert">
              {t("executionUi.couldNotConnectToTheExecutionService")}
              {readiness.query.error.message}
            </p>
            <p className="mt-1 text-xs text-muted-foreground">
              {t("executionUi.checkTheAppCredentialServiceUrlAnd")}
            </p>
          </Card>
        )}
        {state.error && (
          <Card className="p-4" variant="surface">
            <p className="whitespace-pre-wrap break-words text-sm text-destructive" role="alert">
              {state.error}
            </p>
            {/revision|conflict|409|修订/i.test(state.error) && (
              <p className="mt-2 text-sm">
                {t("executionUi.theServerRevisionChangedKeepYourEdits")}
              </p>
            )}
            <Button size="sm" variant="ghost" onClick={handleDismissError}>
              {t("executionUi.dismiss")}
            </Button>
          </Card>
        )}
        {busy && (
          <p className="text-sm text-muted-foreground" role="status">
            {state.pendingAction}…
          </p>
        )}
        {state.notice && (
          <p className="text-sm text-muted-foreground" role="status">
            {state.notice}
          </p>
        )}
        {state.tab === "pipeline" ? (
          <PipelineWorkspace />
        ) : state.tab === "operations" ? (
          <OperationEditor />
        ) : (
          <RunPanel />
        )}
      </div>
    </main>
  );
};
