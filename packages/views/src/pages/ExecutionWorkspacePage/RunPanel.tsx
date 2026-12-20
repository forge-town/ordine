import { useTranslation } from "react-i18next";
import { useCreate, useOne } from "@refinedev/core";
import { ResultAsync } from "neverthrow";
import { Card } from "@repo/ui/card";
import { Button } from "@repo/ui/button";
import { RunRequestInputSchema, type RunRequestReceipt } from "@repo/schemas";
import { useWorkspaceData } from "./useWorkspaceData";
import { useSavePipeline } from "./useSavePipeline";
import { RunInputs } from "./RunInputs";
import { ExecutionOptionsEditor } from "./ExecutionOptionsEditor";
import { ApprovalPanel } from "./ApprovalPanel";
import { JobPanel } from "./JobPanel";
import { ToggleField } from "./ToggleField";
import { TextField } from "./TextField";
export const RunPanel = () => {
  const { t } = useTranslation();

  const { pipeline, pinnedOperation, state, store, readiness, busy, act } = useWorkspaceData();
  const save = useSavePipeline();
  const { mutateAsync } = useCreate<RunRequestReceipt>({ mutationOptions: { retry: false } });
  const receiptQuery = useOne<RunRequestReceipt>({
    resource: "run-requests",
    id: state.submission.request?.requestId ?? "none",
    queryOptions: { enabled: false, retry: false },
  });
  const run = async () => {
    if (!pipeline || store.getState().pendingAction || store.getState().submission.phase !== "idle")
      return;
    store
      .getState()
      .patch({ pendingAction: t("executionUi.savePipeline"), error: null, notice: null });
    const result = await ResultAsync.fromPromise(
      Promise.resolve().then(async () => {
        const saved = state.dirty || pipeline.revision === 0 ? await save(pipeline) : pipeline;
        const request = RunRequestInputSchema.parse({
          apiVersion: 2,
          requestId: crypto.randomUUID(),
          pipelineId: saved.id,
          expectedRevision: saved.revision,
          inputs: store.getState().inputs,
          executionOverrides: store.getState().executionOverrides,
          deliveryRequirements: store.getState().deliveryRequirements,
        });
        if (!store.getState().startRequest(request)) return;
        store.getState().patch({ pendingAction: t("executionUi.submitRunRequest") });
        const response = await mutateAsync({ resource: "run-requests", values: request });
        store.getState().acceptReceipt(response.data);
      }),
      (error) => ({
        message: error instanceof Error ? error.message : t("executionUi.runRequestFailed"),
        statusCode:
          error &&
          typeof error === "object" &&
          "statusCode" in error &&
          typeof error.statusCode === "number"
            ? error.statusCode
            : 0,
      }),
    );
    store.getState().patch({ pendingAction: null });
    if (result.isErr()) {
      if (store.getState().submission.phase === "submitting")
        store
          .getState()
          .failRequest(
            result.error.message,
            result.error.statusCode >= 400 && result.error.statusCode < 500,
          );
      store.getState().patch({ error: result.error.message });
    }
  };
  const deliveryPorts =
    pipeline?.graph.nodes.flatMap(
      (node) =>
        pinnedOperation(node.operation.operationId, node.operation.revision)?.outputPorts.map(
          (port) => ({ nodeId: node.id, port }),
        ) ?? [],
    ) ?? [];
  const handleOverridesChange: NonNullable<
    React.ComponentProps<typeof ExecutionOptionsEditor>["onChange"]
  > = (executionOverrides) => store.getState().patch({ executionOverrides });
  const handleRun: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () => void run();
  const handleRecover: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    void act(
      t("executionUi.checkOriginalRequest"),
      async () => {
        const response = await receiptQuery.query.refetch();
        if (response.error) throw response.error;
        if (!response.data)
          throw new Error(t("executionUi.receiptUnavailableCheckTheSameRequestId"));

        return response.data.data;
      },
      (receipt) => store.getState().acceptReceipt(receipt),
    );
  const handleReset: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    store.getState().resetRequest();

  return (
    <div className="space-y-5">
      {pipeline && (
        <Card className="space-y-5 p-5" variant="surface">
          <div>
            <h2 className="text-lg font-semibold">
              {t("executionUi.run")} {pipeline.name}
            </h2>
            <p className="text-sm text-muted-foreground">
              {state.submission.request && state.submission.phase !== "idle"
                ? t("executionUi.thisRequestIsPinnedToPipelineR", {
                    revision: state.submission.request.expectedRevision,
                  })
                : state.dirty
                  ? t("executionUi.saveFirstThenSubmitTheSavedRevision")
                  : t("executionUi.usingSavedRevisionR", { revision: pipeline.revision })}
              {t("executionUi.submissionApprovalAndExecutionResultsAppearSeparately")}
            </p>
          </div>
          <fieldset className="space-y-5" disabled={busy || state.submission.phase !== "idle"}>
            <RunInputs />
            <details>
              <summary className="cursor-pointer font-medium">
                {t("executionUi.runOverrides")}
              </summary>
              <div className="pt-3">
                <ExecutionOptionsEditor
                  value={state.executionOverrides}
                  onChange={handleOverridesChange}
                />
              </div>
            </details>
            <div className="space-y-3">
              <h3 className="font-medium">{t("executionUi.deliveryRequirements")}</h3>
              <p className="text-xs text-muted-foreground">
                {t("executionUi.selectTheNodePortsThatMustProduce")}
              </p>
              {deliveryPorts.map(({ nodeId, port }) => {
                const requirement = state.deliveryRequirements.find(
                  (item) => item.nodeId === nodeId && item.portId === port.id,
                );
                const handleDeliveryChange: NonNullable<
                  React.ComponentProps<typeof ToggleField>["onChange"]
                > = (enabled) =>
                  store.getState().patch({
                    deliveryRequirements: enabled
                      ? [
                          ...state.deliveryRequirements,
                          { nodeId, portId: port.id, minimumItems: 1 },
                        ]
                      : state.deliveryRequirements.filter((item) => item !== requirement),
                  });
                const handleMinimumItemsChange: NonNullable<
                  React.ComponentProps<typeof TextField>["onChange"]
                > = (value) =>
                  store.getState().patch({
                    deliveryRequirements: state.deliveryRequirements.map((item) =>
                      item === requirement ? { ...item, minimumItems: Number(value) } : item,
                    ),
                  });

                return (
                  <div key={`${nodeId}:${port.id}`} className="flex flex-wrap items-end gap-3">
                    <ToggleField
                      checked={Boolean(requirement)}
                      label={`${nodeId.slice(0, 18)}… / ${port.id} · ${port.valueType}`}
                      onChange={handleDeliveryChange}
                    />
                    {requirement && (
                      <div className="w-36">
                        <TextField
                          label={t("executionUi.minimumItems")}
                          type="number"
                          value={requirement.minimumItems}
                          onChange={handleMinimumItemsChange}
                        />
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </fieldset>
          <div className="flex flex-wrap gap-3">
            <Button
              disabled={
                busy ||
                state.submission.phase !== "idle" ||
                readiness.result?.status !== "ready" ||
                pipeline.graph.nodes.length === 0
              }
              onClick={handleRun}
            >
              {state.dirty || pipeline.revision === 0
                ? t("executionUi.saveAndSubmitRunRequest")
                : t("executionUi.submitRunRequest")}
            </Button>
            {state.submission.phase !== "idle" && state.submission.request && (
              <Button disabled={busy} variant="outline" onClick={handleRecover}>
                {t("executionUi.checkOriginalRequestId")}
              </Button>
            )}
            {["accepted", "rejected", "expired", "invalid"].includes(state.submission.phase) && (
              <Button disabled={busy} variant="ghost" onClick={handleReset}>
                {t("executionUi.configureAnotherRun")}
              </Button>
            )}
          </div>
          {state.submission.request && (
            <div className="space-y-2 rounded-lg bg-surface-2 p-3">
              <p className="font-medium">
                {t("executionUi.requestStatus")}
                {
                  {
                    idle: t("executionUi.notSubmitted"),
                    submitting: t("executionUi.submittingLabel"),
                    uncertain: t("executionUi.unknownResultCheckAgainToRecover"),
                    awaiting_approval: t("executionUi.waitingForApproval"),
                    accepted: t("executionUi.acceptedCheckJob"),
                    rejected: t("executionUi.rejectedByUser"),
                    expired: t("executionUi.requestExpired"),
                    invalid: t("executionUi.invalidInput"),
                  }[state.submission.phase]
                }
              </p>
              <p className="break-all text-xs">requestId：{state.submission.request.requestId}</p>
              {state.submission.error && (
                <p className="text-sm text-destructive" role="alert">
                  {state.submission.error}
                </p>
              )}
              {state.submission.phase === "uncertain" && (
                <p className="text-sm">{t("executionUi.checkThisRequestToConfirmTheServer")}</p>
              )}
            </div>
          )}
        </Card>
      )}
      {!pipeline && (
        <Card className="p-5 text-sm text-muted-foreground" variant="surface">
          {t("executionUi.selectAPipelineBeforeConfiguringInputsAnd")}
        </Card>
      )}
      <ApprovalPanel />
      <JobPanel />
    </div>
  );
};
