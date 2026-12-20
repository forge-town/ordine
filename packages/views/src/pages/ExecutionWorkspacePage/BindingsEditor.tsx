import { useTranslation } from "react-i18next";
import { useState } from "react";
import { Card } from "@repo/ui/card";
import { Button } from "@repo/ui/button";
import type { RuntimeEdgeSource, RuntimeNodePortReference } from "@repo/schemas";
import { useWorkspaceData } from "./useWorkspaceData";
import { ChoiceField } from "./ChoiceField";
import { TextField } from "./TextField";
import { ConditionEditor } from "./ConditionEditor";
export const BindingsEditor = () => {
  const { t } = useTranslation();

  const { pipeline, pinnedOperation, edit, store, busy } = useWorkspaceData();
  const [sourceKey, setSource] = useState("none");
  const [targetKey, setTarget] = useState("none");
  const [outputKey, setOutput] = useState("none");
  if (!pipeline) return null;
  const sources = [
    ...pipeline.graph.inputs.map((port) => ({
      key: `input|${port.id}`,
      label: `Pipeline.${port.id} · ${port.valueType}`,
      port,
      source: { kind: "input" as const, portId: port.id },
    })),
    ...pipeline.graph.nodes.flatMap((node) => {
      const operation = pinnedOperation(node.operation.operationId, node.operation.revision);

      return (
        operation?.outputPorts.map((port) => ({
          key: `node|${node.id}|${port.id}`,
          label: `${operation.name}.${port.id} · ${port.valueType}`,
          port,
          source: { kind: "node" as const, nodeId: node.id, portId: port.id },
        })) ?? []
      );
    }),
  ];
  const targets = pipeline.graph.nodes.flatMap((node) => {
    const operation = pinnedOperation(node.operation.operationId, node.operation.revision);

    return (
      operation?.inputPorts.map((port) => ({
        key: `${node.id}|${port.id}`,
        label: `${operation.name}.${port.id} · ${port.valueType}`,
        port,
        target: { nodeId: node.id, portId: port.id },
      })) ?? []
    );
  });
  const source = sources.find((item) => item.key === sourceKey);
  const target = targets.find((item) => item.key === targetKey);
  const compatible =
    source &&
    target &&
    source.port.valueType === target.port.valueType &&
    !(source.port.cardinality === "many" && target.port.cardinality === "one");
  const add = () => {
    if (!source || !target || !compatible) return;
    if (
      pipeline.graph.edges.some(
        (edge) =>
          JSON.stringify(edge.source) === JSON.stringify(source.source) &&
          JSON.stringify(edge.target) === JSON.stringify(target.target),
      )
    ) {
      store.getState().patch({ error: t("executionUi.thesePortsAreAlreadyConnected") });

      return;
    }
    edit((current) => ({
      ...current,
      graph: {
        ...current.graph,
        edges: [
          ...current.graph.edges,
          {
            id: `edge-${crypto.randomUUID()}`,
            source: source.source as RuntimeEdgeSource,
            target: target.target,
            order: current.graph.edges.filter(
              (edge) =>
                edge.target.nodeId === target.target.nodeId &&
                edge.target.portId === target.target.portId,
            ).length,
          },
        ],
      },
    }));
  };
  const handleSourceChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> = (
    value,
  ) => {
    setSource(value);
    setTarget("none");
  };
  const handleTargetChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> =
    setTarget;
  const handleAddBinding: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = add;
  const handleOutputChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> =
    setOutput;
  const handleAddOutput: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () => {
    const selected = sources.find((item) => item.key === outputKey);
    if (!selected || selected.source.kind !== "node") return;
    const source: RuntimeNodePortReference = {
      nodeId: selected.source.nodeId,
      portId: selected.source.portId,
    };
    edit((current) => ({
      ...current,
      graph: {
        ...current.graph,
        outputs: [
          ...current.graph.outputs,
          {
            port: { ...selected.port, id: `result${current.graph.outputs.length + 1}` },
            source,
          },
        ],
      },
    }));
  };

  return (
    <Card className="space-y-5 p-5" variant="surface">
      <h2 className="font-semibold">{t("executionUi.portBindingsAndPublishedOutputs")}</h2>
      <fieldset className="space-y-4" disabled={busy}>
        <div className="grid gap-3 md:grid-cols-[1fr_1fr_auto]">
          <ChoiceField
            label={t("executionUi.sourcePort")}
            options={[
              { value: "none", label: t("executionUi.chooseAnInputOrNodeOutput") },
              ...sources.map((item) => ({ value: item.key, label: item.label })),
            ]}
            value={sourceKey}
            onChange={handleSourceChange}
          />
          <ChoiceField
            label={t("executionUi.targetInput")}
            options={[
              { value: "none", label: t("executionUi.chooseATargetNodePort") },
              ...targets.map((item) => ({
                value: item.key,
                label: item.label,
                disabled:
                  !source ||
                  source.port.valueType !== item.port.valueType ||
                  (source.port.cardinality === "many" && item.port.cardinality === "one"),
              })),
            ]}
            value={targetKey}
            onChange={handleTargetChange}
          />
          <Button className="self-end" disabled={!compatible} onClick={handleAddBinding}>
            {t("executionUi.addBinding")}
          </Button>
        </div>
        {pipeline.graph.edges.length === 0 && (
          <p className="text-sm text-muted-foreground">
            {t("executionUi.noBindingsYetConnectInputsToPass")}
          </p>
        )}
        {pipeline.graph.edges.map((edge) => {
          const handleOrderChange: NonNullable<
            React.ComponentProps<typeof TextField>["onChange"]
          > = (value) =>
            edit((current) => ({
              ...current,
              graph: {
                ...current.graph,
                edges: current.graph.edges.map((item) =>
                  item.id === edge.id ? { ...item, order: Number(value) } : item,
                ),
              },
            }));
          const handleRemoveBinding: NonNullable<
            React.ComponentProps<typeof Button>["onClick"]
          > = () =>
            edit((current) => ({
              ...current,
              graph: {
                ...current.graph,
                edges: current.graph.edges.filter((item) => item.id !== edge.id),
              },
            }));
          const handleConditionChange: NonNullable<
            React.ComponentProps<typeof ConditionEditor>["onChange"]
          > = (condition) =>
            edit((current) => ({
              ...current,
              graph: {
                ...current.graph,
                edges: current.graph.edges.map((item) =>
                  item.id === edge.id ? { ...item, condition } : item,
                ),
              },
            }));

          return (
            <div key={edge.id} className="space-y-3 rounded-lg bg-surface-2 p-3">
              <div className="flex flex-wrap items-center gap-3">
                <span className="min-w-0 flex-1 break-all text-sm">
                  {edge.source.kind === "input" ? "Pipeline" : edge.source.nodeId}.
                  {edge.source.portId} → {edge.target.nodeId}.{edge.target.portId}
                </span>
                <div className="w-24">
                  <TextField
                    label={t("executionUi.order")}
                    type="number"
                    value={edge.order}
                    onChange={handleOrderChange}
                  />
                </div>
                <Button variant="ghost" onClick={handleRemoveBinding}>
                  {t("executionUi.removeBinding")}
                </Button>
              </div>
              <details>
                <summary className="cursor-pointer text-sm">
                  {t("executionUi.condition")}
                  {edge.condition?.operator ?? t("executionUi.always")}
                </summary>
                <div className="pt-3">
                  <ConditionEditor
                    value={edge.condition}
                    valueType={
                      sources.find(
                        (item) => JSON.stringify(item.source) === JSON.stringify(edge.source),
                      )?.port.valueType
                    }
                    onChange={handleConditionChange}
                  />
                </div>
              </details>
            </div>
          );
        })}
        <div className="border-t border-border pt-4">
          <div className="flex flex-wrap items-end gap-3">
            <div className="min-w-52 flex-1">
              <ChoiceField
                label={t("executionUi.publishAsPipelineOutput")}
                options={[
                  { value: "none", label: t("executionUi.chooseANodeOutputPort") },
                  ...sources
                    .filter((item) => item.source.kind === "node")
                    .map((item) => ({ value: item.key, label: item.label })),
                ]}
                value={outputKey}
                onChange={handleOutputChange}
              />
            </div>
            <Button disabled={outputKey === "none"} variant="outline" onClick={handleAddOutput}>
              {t("executionUi.addPublishedOutput")}
            </Button>
          </div>
          <div className="mt-3 space-y-2">
            {pipeline.graph.outputs.map((output, index) => {
              const handleOutputIdChange: NonNullable<
                React.ComponentProps<typeof TextField>["onChange"]
              > = (id) =>
                edit((current) => ({
                  ...current,
                  graph: {
                    ...current.graph,
                    outputs: current.graph.outputs.map((entry, i) =>
                      i === index ? { ...entry, port: { ...entry.port, id } } : entry,
                    ),
                  },
                }));
              const handleRemoveOutput: NonNullable<
                React.ComponentProps<typeof Button>["onClick"]
              > = () =>
                edit((current) => ({
                  ...current,
                  graph: {
                    ...current.graph,
                    outputs: current.graph.outputs.filter((_, i) => i !== index),
                  },
                }));

              return (
                <div key={index} className="grid items-end gap-3 sm:grid-cols-[1fr_2fr_auto]">
                  <TextField
                    label={t("executionUi.pipelineOutputId")}
                    value={output.port.id}
                    onChange={handleOutputIdChange}
                  />
                  <span className="break-all py-2 text-xs text-muted-foreground">
                    {output.source.nodeId}.{output.source.portId} · {output.port.valueType}
                  </span>
                  <Button variant="ghost" onClick={handleRemoveOutput}>
                    {t("executionUi.removeOutput")}
                  </Button>
                </div>
              );
            })}
          </div>
        </div>
      </fieldset>
    </Card>
  );
};
