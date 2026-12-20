import { removePipelineNode } from "./removePipelineNode";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
import type { RuntimeNode } from "@repo/schemas";
import { useWorkspaceData } from "./useWorkspaceData";
import { ChoiceField } from "./ChoiceField";
import { TextField } from "./TextField";
import { ToggleField } from "./ToggleField";
import { ExecutionOptionsEditor } from "./ExecutionOptionsEditor";
import { ConditionEditor } from "./ConditionEditor";
export const NodeInspector = () => {
  const { t } = useTranslation();

  const { pipeline, state, store, operations, pinnedOperation, edit, busy } = useWorkspaceData();
  const node = pipeline?.graph.nodes.find((entry) => entry.id === state.selectedNodeId);
  if (!pipeline || !node)
    return (
      <Card className="p-5 text-sm text-muted-foreground" variant="surface">
        {t("executionUi.selectANodeToEditItsExecution")}
      </Card>
    );
  const operation = pinnedOperation(node.operation.operationId, node.operation.revision);
  const latest = operations.result.data.find((entry) => entry.id === node.operation.operationId);
  const update = (patch: Partial<RuntimeNode>) =>
    edit((current) => ({
      ...current,
      graph: {
        ...current.graph,
        nodes: current.graph.nodes.map((entry) =>
          entry.id === node.id ? { ...entry, ...patch } : entry,
        ),
      },
    }));
  const handleDeleteNode: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () => {
    edit((current) => removePipelineNode(current, node.id));
    store.getState().patch({ selectedNodeId: null });
  };
  const handleUpgrade: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () => {
    if (!latest) return;

    return update({ operation: { operationId: latest.id, revision: latest.revision } });
  };
  const handleFailurePolicyChange: NonNullable<
    React.ComponentProps<typeof ChoiceField>["onChange"]
  > = (failurePolicy) => update({ failurePolicy: failurePolicy as RuntimeNode["failurePolicy"] });
  const handleAttemptsChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
    value,
  ) => update({ retry: { ...node.retry, maxAttempts: Number(value) } });
  const handleErrorCodesChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
    value,
  ) =>
    update({
      retry: {
        ...node.retry,
        retryableCodes: value
          .split(",")
          .map((code) => code.trim())
          .filter(Boolean),
      },
    });
  const handleCheckpointChange: NonNullable<
    React.ComponentProps<typeof ToggleField>["onChange"]
  > = (checkpoint) => update({ checkpoint });
  const handleOverridesChange: NonNullable<
    React.ComponentProps<typeof ExecutionOptionsEditor>["onChange"]
  > = (executionOverrides) => update({ executionOverrides });
  const handleLoopChange: NonNullable<React.ComponentProps<typeof ToggleField>["onChange"]> = (
    enabled,
  ) =>
    update({
      loop: enabled
        ? {
            maxIterations: 2,
            until: {
              portId: operation!.outputPorts[0]!.id,
              condition: { operator: "non_empty", negate: false },
            },
            feedback: [],
          }
        : undefined,
    });
  const handleIterationsChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
    value,
  ) => update({ loop: { ...node.loop!, maxIterations: Number(value) } });
  const handleStopPortChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> = (
    portId,
  ) =>
    update({
      loop: {
        ...node.loop!,
        until: { portId, condition: { operator: "non_empty", negate: false } },
      },
    });
  const handleConditionChange: NonNullable<
    React.ComponentProps<typeof ConditionEditor>["onChange"]
  > = (condition) => {
    if (condition) update({ loop: { ...node.loop!, until: { ...node.loop!.until, condition } } });
  };
  const handleAddFeedback: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    update({
      loop: {
        ...node.loop!,
        feedback: [
          ...node.loop!.feedback,
          {
            sourcePort: operation!.outputPorts[0]!.id,
            targetPort: operation!.inputPorts[0]!.id,
          },
        ],
      },
    });
  const handleGroupChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> = (
    id,
  ) =>
    edit((current) => ({
      ...current,
      editor: {
        ...current.editor,
        groups: current.editor.groups.map((group) => ({
          ...group,
          nodeIds:
            group.id === id
              ? [...group.nodeIds.filter((entry) => entry !== node.id), node.id]
              : group.nodeIds.filter((entry) => entry !== node.id),
        })),
      },
    }));
  const handleCreateGroup: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    edit((current) => ({
      ...current,
      editor: {
        ...current.editor,
        groups: [
          ...current.editor.groups.map((group) => ({
            ...group,
            nodeIds: group.nodeIds.filter((entry) => entry !== node.id),
          })),
          {
            id: `group-${crypto.randomUUID()}`,
            label: t("executionUi.group", { index: current.editor.groups.length + 1 }),
            nodeIds: [node.id],
          },
        ],
      },
    }));

  return (
    <Card className="min-w-0 p-5" variant="surface">
      <fieldset className="space-y-4" disabled={busy}>
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 className="font-semibold">
              {operation?.name ?? t("executionUi.unresolvedRevision")}
            </h2>
            <p className="break-all text-xs text-muted-foreground">
              {node.id} {t("executionUi.pinnedRLabel")}
              {node.operation.revision}
            </p>
          </div>
          <Button size="sm" variant="ghost" onClick={handleDeleteNode}>
            {t("executionUi.deleteNode")}
          </Button>
        </div>
        {latest && latest.revision > node.operation.revision && (
          <Button variant="outline" onClick={handleUpgrade}>
            {t("executionUi.upgradeToR")}
            {latest.revision}
            {t("executionUi.reviewConnections")}
          </Button>
        )}
        <ChoiceField
          label={t("executionUi.failurePolicy")}
          options={[
            { value: "required", label: t("executionUi.requiredFailTheJob") },
            { value: "best_effort", label: t("executionUi.bestEffortWarnAndContinue") },
          ]}
          value={node.failurePolicy}
          onChange={handleFailurePolicyChange}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          <TextField
            label={t("executionUi.maximumAttempts13")}
            type="number"
            value={node.retry.maxAttempts}
            onChange={handleAttemptsChange}
          />
          <TextField
            label={t("executionUi.retryableErrorCodesCommaSeparated")}
            value={node.retry.retryableCodes.join(", ")}
            onChange={handleErrorCodesChange}
          />
        </div>
        <ToggleField
          checked={node.checkpoint}
          label={t("executionUi.checkpointBeforeExecution")}
          onChange={handleCheckpointChange}
        />
        <details>
          <summary className="cursor-pointer font-medium">
            {t("executionUi.nodeParametersAndTimeouts")}
          </summary>
          <div className="pt-3">
            <ExecutionOptionsEditor
              node
              agent={operation?.executor.kind === "agent"}
              value={node.executionOverrides}
              onChange={handleOverridesChange}
            />
          </div>
        </details>
        <ToggleField
          checked={Boolean(node.loop)}
          disabled={!operation?.outputPorts.length}
          label={t("executionUi.boundedLoop")}
          onChange={handleLoopChange}
        />
        {node.loop && (
          <div className="space-y-3 rounded-lg bg-surface-2 p-3">
            <TextField
              label={t("executionUi.maximumIterations120")}
              type="number"
              value={node.loop.maxIterations}
              onChange={handleIterationsChange}
            />
            <ChoiceField
              label={t("executionUi.stopConditionOutputPort")}
              options={
                operation?.outputPorts.map((port) => ({
                  value: port.id,
                  label: `${port.id} · ${port.valueType}`,
                })) ?? []
              }
              value={node.loop.until.portId}
              onChange={handleStopPortChange}
            />
            <ConditionEditor
              optional={false}
              value={node.loop.until.condition}
              valueType={
                operation?.outputPorts.find((port) => port.id === node.loop?.until.portId)
                  ?.valueType
              }
              onChange={handleConditionChange}
            />
            <h3 className="text-sm font-medium">{t("executionUi.loopFeedbackBindings")}</h3>
            {node.loop.feedback.map((binding, index) => {
              const handleFeedbackSourceChange: NonNullable<
                React.ComponentProps<typeof ChoiceField>["onChange"]
              > = (sourcePort) =>
                update({
                  loop: {
                    ...node.loop!,
                    feedback: node.loop!.feedback.map((item, current) =>
                      current === index ? { ...item, sourcePort } : item,
                    ),
                  },
                });
              const handleFeedbackTargetChange: NonNullable<
                React.ComponentProps<typeof ChoiceField>["onChange"]
              > = (targetPort) =>
                update({
                  loop: {
                    ...node.loop!,
                    feedback: node.loop!.feedback.map((item, current) =>
                      current === index ? { ...item, targetPort } : item,
                    ),
                  },
                });
              const handleRemoveFeedback: NonNullable<
                React.ComponentProps<typeof Button>["onClick"]
              > = () =>
                update({
                  loop: {
                    ...node.loop!,
                    feedback: node.loop!.feedback.filter((_, current) => current !== index),
                  },
                });

              return (
                <div key={index} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]">
                  <ChoiceField
                    label={t("executionUi.sourceOutput")}
                    options={
                      operation?.outputPorts.map((port) => ({ value: port.id, label: port.id })) ??
                      []
                    }
                    value={binding.sourcePort}
                    onChange={handleFeedbackSourceChange}
                  />
                  <ChoiceField
                    label={t("executionUi.targetInput")}
                    options={
                      operation?.inputPorts.map((port) => ({ value: port.id, label: port.id })) ??
                      []
                    }
                    value={binding.targetPort}
                    onChange={handleFeedbackTargetChange}
                  />
                  <Button variant="ghost" onClick={handleRemoveFeedback}>
                    {t("executionUi.removeLabel")}
                  </Button>
                </div>
              );
            })}
            <Button
              disabled={!operation?.inputPorts.length || operation.outputPorts.length === 0}
              size="sm"
              variant="outline"
              onClick={handleAddFeedback}
            >
              {t("executionUi.addFeedbackBinding")}
            </Button>
          </div>
        )}
        <ChoiceField
          label={t("executionUi.visualGroupLayoutOnly")}
          options={[
            { value: "none", label: t("executionUi.noGroup") },
            ...pipeline.editor.groups.map((group) => ({ value: group.id, label: group.label })),
          ]}
          value={
            pipeline.editor.groups.find((group) => group.nodeIds.includes(node.id))?.id ?? "none"
          }
          onChange={handleGroupChange}
        />
        <Button size="sm" variant="outline" onClick={handleCreateGroup}>
          {t("executionUi.createVisualGroup")}
        </Button>
      </fieldset>
    </Card>
  );
};
