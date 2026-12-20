import { useTranslation } from "react-i18next";
import { useRef, useState } from "react";
import { useCreate } from "@refinedev/core";
import { Result, ResultAsync } from "neverthrow";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import type { ExecutionInputAsset, ExecutionPortDefinition } from "@repo/schemas";
import { encodeExecutionFile } from "../../execution/files";
import { TextField } from "../ExecutionWorkspacePage/TextField";
import { InputAssetDetails } from "../ExecutionWorkspacePage/InputAssetDetails";

export const CanvasPublishedInputs = ({
  ports,
  drafts,
  onChange,
  disabled,
  onBusyChange,
}: {
  ports: ExecutionPortDefinition[];
  drafts: Record<string, string>;
  onChange: (drafts: Record<string, string>) => void;
  disabled: boolean;
  onBusyChange: (busy: boolean) => void;
}) => {
  const { t } = useTranslation();

  const { mutateAsync } = useCreate<ExecutionInputAsset>({ mutationOptions: { retry: false } });
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const uploadLock = useRef(false);
  const upload = async (port: ExecutionPortDefinition, file: File) => {
    if (disabled || uploadLock.current) return;
    uploadLock.current = true;
    setUploading(true);
    onBusyChange(true);
    const result = await ResultAsync.fromPromise(
      Promise.resolve().then(async () => {
        const previous =
          port.cardinality === "many" && drafts[port.id] !== undefined
            ? Result.fromThrowable(
                (): unknown => JSON.parse(drafts[port.id]!),
                () => new Error(t("executionUi.correctTheFileReferenceArrayFirst")),
              )()
            : null;
        if (
          previous?.isErr() ||
          (previous?.isOk() &&
            (!Array.isArray(previous.value) ||
              previous.value.some((entry) => typeof entry !== "string")))
        )
          throw new Error(t("executionUi.correctTheFileReferenceArrayFirst"));
        const input = await encodeExecutionFile(file);
        const response = await mutateAsync({
          dataProviderName: "execution",
          resource: "input-assets",
          values: { ...input, mimeType: file.type || port.mimeTypes?.[0] || input.mimeType },
        });
        onChange({
          ...drafts,
          [port.id]:
            port.cardinality === "many"
              ? JSON.stringify([
                  ...(previous?.isOk() ? (previous.value as string[]) : []),
                  response.data.artifactId,
                ])
              : response.data.artifactId,
        });
      }),
      () => t("executionUi.importFailedTryAgain"),
    );
    uploadLock.current = false;
    setUploading(false);
    onBusyChange(false);
    setError(result.isErr() ? result.error : null);
  };

  return (
    <fieldset
      aria-label={t("executionUi.publishedPipelineInputs")}
      className="space-y-4"
      disabled={disabled || uploading}
    >
      {ports.length === 0 && (
        <p className="text-sm text-muted-foreground">
          {t("executionUi.thisPipelineDefinesNoExternalInputs")}
        </p>
      )}
      {ports.map((port) => {
        const handleDraftChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
          value,
        ) => onChange({ ...drafts, [port.id]: value });
        const handleOmitInput = () =>
          onChange(Object.fromEntries(Object.entries(drafts).filter(([id]) => id !== port.id)));
        const handleFileChange: NonNullable<React.ComponentProps<typeof Input>["onChange"]> = (
          event,
        ) => {
          const file = event.target.files?.[0];
          if (file) void upload(port, file);
          event.target.value = "";
        };

        return (
          <div key={port.id} className="space-y-2 rounded-xl border border-border bg-surface-2 p-3">
            <TextField
              hint={`${port.valueType} · ${port.cardinality === "many" ? t("executionUi.multipleValuesInAnOrderedJsonArray") : t("executionUi.singleValue")} · ${port.allowEmpty ? t("executionUi.emptyAllowed") : t("executionUi.cannotBeEmpty")}${port.valueType === "artifact" ? t("executionUi.enterAnArtifactId") : ""}`}
              label={`${port.id} · ${port.required ? t("executionUi.required") : t("executionUi.optional")}`}
              multiline={port.valueType !== "artifact" || port.cardinality === "many"}
              value={drafts[port.id] ?? ""}
              onChange={handleDraftChange}
            />
            {!port.required && drafts[port.id] !== undefined && (
              <Button size="sm" type="button" variant="ghost" onClick={handleOmitInput}>
                {t("executionUi.omitThisOptionalInput")}
              </Button>
            )}
            {port.valueType === "artifact" && (
              <>
                <Label htmlFor={`canonical-file-${port.id}`}>
                  {t("executionUi.importFileUseAnArrayOfArtifact")}
                </Label>
                <Input
                  accept={port.mimeTypes?.join(",")}
                  id={`canonical-file-${port.id}`}
                  type="file"
                  onChange={handleFileChange}
                />
                {port.cardinality === "one" && drafts[port.id] && (
                  <InputAssetDetails dataProviderName="execution" id={drafts[port.id]!} />
                )}
              </>
            )}
          </div>
        );
      })}
      {error && (
        <p className="text-sm text-destructive" role="alert">
          {error}
        </p>
      )}
    </fieldset>
  );
};
