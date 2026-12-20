import { useTranslation } from "react-i18next";
import { useCreate } from "@refinedev/core";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { Button } from "@repo/ui/button";
import {
  ExecutionJsonValueSchema,
  type ExecutionInputAsset,
  type ExecutionValue,
} from "@repo/schemas";
import { encodeExecutionFile } from "../../execution/files";
import { useWorkspaceData } from "./useWorkspaceData";
import { TextField } from "./TextField";
import { JsonField } from "./JsonField";
import { InputAssetDetails } from "./InputAssetDetails";
export const RunInputs = () => {
  const { t } = useTranslation();

  const { pipeline, state, store, act, busy } = useWorkspaceData();
  const { mutateAsync } = useCreate<ExecutionInputAsset>({ mutationOptions: { retry: false } });
  if (!pipeline) return null;
  const setValues = (portId: string, values: ExecutionValue[]) =>
    store.getState().patch({ inputs: { ...store.getState().inputs, [portId]: values } });

  return (
    <div className="space-y-4">
      {pipeline.graph.inputs.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {t("executionUi.thisPipelineDefinesNoExternalInputs")}
        </p>
      )}
      {pipeline.graph.inputs.map((port) => {
        const values = state.inputs[port.id] ?? [];
        const append = (value: ExecutionValue) =>
          setValues(
            port.id,
            port.cardinality === "one"
              ? [value]
              : [...(store.getState().inputs[port.id] ?? []), value],
          );
        const handleAddInput: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
          append(
            port.valueType === "json" ? { kind: "json", value: {} } : { kind: "text", value: "" },
          );
        const handleFileChange: NonNullable<React.ComponentProps<typeof Input>["onChange"]> = (
          event,
        ) => {
          const file = event.target.files?.[0];
          if (!file) return;
          void act(
            t("executionUi.importFile"),
            async () => {
              const input = await encodeExecutionFile(file);

              return mutateAsync({
                resource: "input-assets",
                values: {
                  ...input,
                  mimeType: file.type || port.mimeTypes?.[0] || input.mimeType,
                },
              });
            },
            (response) => append({ kind: "artifact", artifactId: response.data.artifactId }),
          );
          event.target.value = "";
        };
        const handleAddArtifact: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
          append({ kind: "artifact", artifactId: "" });

        return (
          <div key={port.id} className="space-y-3 rounded-lg bg-surface-2 p-3">
            <div>
              <h3 className="font-medium">
                {port.id}{" "}
                {port.required ? t("executionUi.requiredLabel") : t("executionUi.optionalLabel")}
              </h3>
              <p className="text-xs text-muted-foreground">
                {port.valueType} ·{" "}
                {port.cardinality === "many"
                  ? t("executionUi.multipleValuesInListOrder")
                  : t("executionUi.singleValue")}{" "}
                ·{" "}
                {port.allowEmpty
                  ? t("executionUi.emptyAllowed")
                  : t("executionUi.cannotBeEmptyLabel")}
              </p>
            </div>
            {values.map((value, index) => {
              const handleTextChange: NonNullable<
                React.ComponentProps<typeof TextField>["onChange"]
              > = (text) =>
                setValues(
                  port.id,
                  values.map((entry, current) =>
                    current === index ? { kind: "text", value: text } : entry,
                  ),
                );
              const handleJsonCommit: NonNullable<
                React.ComponentProps<typeof JsonField>["onCommit"]
              > = (json) =>
                setValues(
                  port.id,
                  values.map((entry, current) =>
                    current === index
                      ? ExecutionJsonValueSchema.parse({ kind: "json", value: json })
                      : entry,
                  ),
                );
              const handleArtifactChange: NonNullable<
                React.ComponentProps<typeof TextField>["onChange"]
              > = (artifactId) =>
                setValues(
                  port.id,
                  values.map((entry, current) =>
                    current === index ? { kind: "artifact", artifactId } : entry,
                  ),
                );
              const handleRemoveInput: NonNullable<
                React.ComponentProps<typeof Button>["onClick"]
              > = () =>
                setValues(
                  port.id,
                  values.filter((_, current) => current !== index),
                );
              const handleReorderInput: NonNullable<
                React.ComponentProps<typeof Button>["onClick"]
              > = () => {
                const reordered = [...values];
                [reordered[index - 1], reordered[index]] = [
                  reordered[index]!,
                  reordered[index - 1]!,
                ];
                setValues(port.id, reordered);
              };

              return (
                <div key={index} className="space-y-2 border-b border-border/70 pb-3">
                  {value.kind === "text" ? (
                    <TextField
                      multiline
                      label={t("executionUi.textLabel", { index: index + 1 })}
                      value={value.value}
                      onChange={handleTextChange}
                    />
                  ) : value.kind === "json" ? (
                    <JsonField
                      label={t("executionUi.jsonInput", { index: index + 1 })}
                      schema={ExecutionJsonValueSchema.shape.value}
                      value={value.value}
                      onCommit={handleJsonCommit}
                    />
                  ) : (
                    <>
                      <TextField
                        label="Artifact ID"
                        value={value.artifactId}
                        onChange={handleArtifactChange}
                      />
                      <InputAssetDetails id={value.artifactId} />
                    </>
                  )}
                  <div className="flex gap-2">
                    <Button disabled={busy} size="sm" variant="ghost" onClick={handleRemoveInput}>
                      {t("executionUi.removeThisValue")}
                    </Button>
                    {index > 0 && (
                      <Button
                        disabled={busy}
                        size="sm"
                        variant="ghost"
                        onClick={handleReorderInput}
                      >
                        {t("executionUi.moveUp")}
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
            {(port.cardinality === "many" || values.length === 0) &&
              port.valueType !== "artifact" && (
                <Button disabled={busy} size="sm" variant="outline" onClick={handleAddInput}>
                  {t("executionUi.add")}
                  {port.valueType === "json" ? " JSON" : t("executionUi.text")}
                  {t("executionUi.inputLabel")}
                </Button>
              )}
            {port.valueType === "artifact" && (
              <div className="space-y-2">
                <Label htmlFor={`upload-${port.id}`}>
                  {t("executionUi.importLocalFileUpTo8Mib")}
                </Label>
                <Input
                  accept={port.mimeTypes?.join(",")}
                  disabled={busy}
                  id={`upload-${port.id}`}
                  type="file"
                  onChange={handleFileChange}
                />
                <Button disabled={busy} size="sm" variant="ghost" onClick={handleAddArtifact}>
                  {t("executionUi.useExistingArtifactId")}
                </Button>
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
};
