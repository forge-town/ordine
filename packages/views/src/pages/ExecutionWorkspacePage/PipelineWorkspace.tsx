import { useTranslation } from "react-i18next";
import { Card } from "@repo/ui/card";
import { Button } from "@repo/ui/button";
import { useWorkspaceData } from "./useWorkspaceData";
import { newPipeline } from "./_store";
import { TextField } from "./TextField";
import { PortsEditor } from "./PortsEditor";
import { PipelineCanvas } from "./PipelineCanvas";
import { NodeInspector } from "./NodeInspector";
import { BindingsEditor } from "./BindingsEditor";
import { useSavePipeline } from "./useSavePipeline";
export const PipelineWorkspace = () => {
  const { t } = useTranslation();

  const { pipeline, pipelines, edit, store, state, act, busy } = useWorkspaceData();
  const save = useSavePipeline();
  const handleCreatePipeline: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () => {
    if (state.dirty) {
      store.getState().patch({ error: t("executionUi.saveOrDiscardYourPendingEditsFirst") });

      return;
    }
    store.getState().edit(newPipeline());
  };
  const handleRefresh: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    void pipelines.query.refetch();
  const handleDiscard: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () => {
    if (!pipeline) return;

    const saved = pipelines.result.data.find((entry) => entry.id === pipeline.id);
    if (saved) store.getState().choosePipeline(structuredClone(saved));
  };
  const handleSave: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () => {
    if (!pipeline) return;

    return void act(t("executionUi.savePipeline"), () => save(pipeline));
  };
  const handleConfigureRun: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    store.getState().patch({ tab: "run" });
  const handleNameChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
    name,
  ) => edit((current) => ({ ...current, name }));
  const handleDescriptionChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
    description,
  ) => edit((current) => ({ ...current, description }));
  const handleContextChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
    sharedContext,
  ) => edit((current) => ({ ...current, sharedContext }));
  const handleInputsChange: NonNullable<React.ComponentProps<typeof PortsEditor>["onChange"]> = (
    inputs,
  ) =>
    edit((current) => ({
      ...current,
      graph: {
        ...current.graph,
        inputs,
        edges: current.graph.edges.filter(
          (edge) =>
            edge.source.kind !== "input" || inputs.some((port) => port.id === edge.source.portId),
        ),
      },
    }));

  return (
    <fieldset className="min-w-0 space-y-5" disabled={busy}>
      <Card className="p-4" variant="surface">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="font-semibold">Pipelines</h2>
          <Button size="sm" variant="ghost" onClick={handleRefresh}>
            {t("executionUi.refreshList")}
          </Button>
          <Button disabled={busy} size="sm" onClick={handleCreatePipeline}>
            {t("executionUi.newPipeline")}
          </Button>
        </div>
        {pipelines.query.isLoading && (
          <p className="mt-3 text-sm" role="status">
            {t("executionUi.loadingPipelines")}
          </p>
        )}
        {pipelines.query.error && (
          <p className="mt-3 text-sm text-destructive" role="alert">
            {pipelines.query.error.message}
            <Button variant="ghost" onClick={handleRefresh}>
              {t("executionUi.reload")}
            </Button>
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {pipelines.result.data.map((entry) => {
            const handleSelectPipeline: NonNullable<
              React.ComponentProps<typeof Button>["onClick"]
            > = () => {
              if (state.dirty) {
                store
                  .getState()
                  .patch({ error: t("executionUi.saveOrDiscardYourPendingEditsFirst") });

                return;
              }
              store.getState().choosePipeline(structuredClone(entry));
            };

            return (
              <Button
                key={entry.id}
                disabled={busy}
                variant={pipeline?.id === entry.id ? "secondary" : "outline"}
                onClick={handleSelectPipeline}
              >
                {entry.name} · r{entry.revision}
              </Button>
            );
          })}
        </div>
        {pipelines.result.data.length === 0 && !pipelines.query.isLoading && (
          <p className="mt-3 text-sm text-muted-foreground">
            {t("executionUi.noPipelinesYetCreateAPipelineThen")}
          </p>
        )}
      </Card>
      {pipeline && (
        <>
          <Card className="space-y-4 p-5" variant="surface">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-lg font-semibold">
                  {pipeline.name || t("executionUi.untitledPipeline")}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {state.dirty
                    ? t("executionUi.unsavedChanges")
                    : t("executionUi.savedRevisionR", { revision: pipeline.revision })}{" "}
                  {t("executionUi.executionProtocolV2")}
                </p>
              </div>
              <div className="flex gap-2">
                <Button disabled={busy || !state.dirty} variant="outline" onClick={handleDiscard}>
                  {t("executionUi.discardEdits")}
                </Button>
                <Button disabled={busy || pipeline.graph.nodes.length === 0} onClick={handleSave}>
                  {t("executionUi.savePipeline")}
                </Button>
                <Button
                  disabled={busy || pipeline.graph.nodes.length === 0}
                  variant="outline"
                  onClick={handleConfigureRun}
                >
                  {t("executionUi.configureRun")}
                </Button>
              </div>
            </div>
            <fieldset className="space-y-3" disabled={busy}>
              <TextField
                label={t("executionUi.pipelineName")}
                value={pipeline.name}
                onChange={handleNameChange}
              />
              <TextField
                label={t("executionUi.descriptionLabel")}
                value={pipeline.description}
                onChange={handleDescriptionChange}
              />
              <details>
                <summary className="cursor-pointer text-sm">
                  {t("executionUi.sharedContext")}
                </summary>
                <div className="pt-3">
                  <TextField
                    multiline
                    label={t("executionUi.contextPassedToEveryNode")}
                    value={pipeline.sharedContext}
                    onChange={handleContextChange}
                  />
                </div>
              </details>
            </fieldset>
          </Card>
          <div className="grid items-start gap-5 2xl:grid-cols-[minmax(0,1.5fr)_minmax(340px,1fr)]">
            <PipelineCanvas />
            <NodeInspector />
          </div>
          <Card className="p-5" variant="surface">
            <PortsEditor
              label={t("executionUi.pipelineInputPorts")}
              ports={pipeline.graph.inputs}
              onChange={handleInputsChange}
            />
          </Card>
          <BindingsEditor />
          {pipeline.editor.groups.length > 0 && (
            <Card className="space-y-3 p-5" variant="surface">
              <h2 className="font-semibold">{t("executionUi.visualGroups")}</h2>
              {pipeline.editor.groups.map((group) => {
                const handleGroupLabelChange: NonNullable<
                  React.ComponentProps<typeof TextField>["onChange"]
                > = (label) =>
                  edit((current) => ({
                    ...current,
                    editor: {
                      ...current.editor,
                      groups: current.editor.groups.map((item) =>
                        item.id === group.id ? { ...item, label } : item,
                      ),
                    },
                  }));
                const handleDeleteGroup: NonNullable<
                  React.ComponentProps<typeof Button>["onClick"]
                > = () =>
                  edit((current) => ({
                    ...current,
                    editor: {
                      ...current.editor,
                      groups: current.editor.groups.filter((item) => item.id !== group.id),
                    },
                  }));

                return (
                  <div key={group.id} className="flex items-end gap-3">
                    <div className="min-w-0 flex-1">
                      <TextField
                        label={t("executionUi.groupName")}
                        value={group.label}
                        onChange={handleGroupLabelChange}
                      />
                    </div>
                    <Button variant="ghost" onClick={handleDeleteGroup}>
                      {t("executionUi.deleteGroup")}
                    </Button>
                  </div>
                );
              })}
            </Card>
          )}
        </>
      )}
    </fieldset>
  );
};
