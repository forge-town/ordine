import { useTranslation } from "react-i18next";
import { Card } from "@repo/ui/card";
import { Button } from "@repo/ui/button";
import { TextField } from "./TextField";
import { ChoiceField } from "./ChoiceField";
import { PortsEditor } from "./PortsEditor";
import { ExecutionOptionsEditor } from "./ExecutionOptionsEditor";
import { useOperationDraft } from "./useOperationDraft";

export const OperationEditor = () => {
  const { t } = useTranslation();

  const operationDraft = useOperationDraft();
  const {
    store,
    operations,
    busy,
    draft,
    change,
    executor,
    handleCreateOperation,
    handleRetry,
    handleSaveRevision,
    handleNameChange,
    handleExecutorChange,
    handleDescriptionChange,
    handleLanguageChange,
    handleOutputModeChange,
    handleSourceChange,
    handleInstructionChange,
    handleSystemPromptChange,
    handleBuiltinChange,
    handleInputPortsChange,
    handleOutputPortsChange,
    handleExecutionDefaultsChange,
  } = operationDraft;

  return (
    <div className="grid gap-5 xl:grid-cols-[260px_minmax(0,1fr)]">
      <Card className="space-y-3 p-4" variant="surface">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Operations</h2>
          <Button disabled={busy} size="sm" onClick={handleCreateOperation}>
            {t("executionUi.new")}
          </Button>
        </div>
        {operations.query.isLoading && <p role="status">{t("executionUi.loading")}</p>}
        {operations.query.error && (
          <p className="text-sm text-destructive" role="alert">
            {operations.query.error.message}
            <Button variant="ghost" onClick={handleRetry}>
              {t("executionUi.retry")}
            </Button>
          </p>
        )}
        {operations.result.data.length === 0 && !operations.query.isLoading && (
          <p className="text-sm text-muted-foreground">
            {t("executionUi.createReusableStepsEachSaveCreatesA")}
          </p>
        )}
        {operations.result.data.map((operation) => {
          const handleSelectOperation: NonNullable<
            React.ComponentProps<typeof Button>["onClick"]
          > = () => store.getState().patch({ operationDraft: structuredClone(operation) });

          return (
            <Button
              key={operation.id}
              className="h-auto w-full justify-start whitespace-normal text-left"
              variant={draft?.id === operation.id ? "secondary" : "ghost"}
              onClick={handleSelectOperation}
            >
              <span>
                {operation.name}
                <span className="block text-xs text-muted-foreground">
                  {operation.executor.kind} · r{operation.revision}
                </span>
              </span>
            </Button>
          );
        })}
      </Card>
      <Card className="min-w-0 p-5" variant="surface">
        {draft ? (
          <fieldset className="space-y-5" disabled={busy}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-semibold">
                  {draft.revision === 0
                    ? t("executionUi.createOperation")
                    : t("executionUi.editNewRevisionR", { revision: draft.revision + 1 })}
                </h2>
                <p className="text-xs text-muted-foreground">
                  {t("executionUi.publishedRevisionR")}
                  {draft.revision} {t("executionUi.isImmutableExistingReferencesStayPinned")}
                </p>
              </div>
              <Button onClick={handleSaveRevision}>{t("executionUi.saveNewRevision")}</Button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <TextField
                label={t("executionUi.operationName")}
                value={draft.name}
                onChange={handleNameChange}
              />
              <ChoiceField
                label={t("executionUi.executor")}
                options={[
                  { value: "builtin", label: t("executionUi.builtIn") },
                  { value: "script", label: t("executionUi.script") },
                  { value: "agent", label: t("executionUi.agentInstructions") },
                ]}
                value={executor?.kind ?? "builtin"}
                onChange={handleExecutorChange}
              />
            </div>
            <TextField
              multiline
              label={t("executionUi.descriptionLabel")}
              value={draft.description}
              onChange={handleDescriptionChange}
            />
            {executor?.kind === "script" && (
              <div className="space-y-3">
                <div className="grid gap-3 sm:grid-cols-2">
                  <ChoiceField
                    label={t("executionUi.scriptLanguage")}
                    options={[
                      { value: "javascript", label: "JavaScript" },
                      { value: "python", label: "Python" },
                      { value: "bash", label: "Bash" },
                    ]}
                    value={executor.language}
                    onChange={handleLanguageChange}
                  />
                  <ChoiceField
                    label={t("executionUi.outputFormat")}
                    options={[
                      { value: "text", label: t("executionUi.standardOutputTextPort") },
                      { value: "json", label: t("executionUi.standardOutputJsonPort") },
                      { value: "manifest", label: t("executionUi.explicitArtifactManifest") },
                    ]}
                    value={executor.outputMode}
                    onChange={handleOutputModeChange}
                  />
                </div>
                <TextField
                  multiline
                  hint={t("executionUi.standardInputIsV2JsonWithInputs")}
                  label={t("executionUi.scriptSource")}
                  value={executor.source}
                  onChange={handleSourceChange}
                />
              </div>
            )}
            {executor?.kind === "agent" && (
              <div className="space-y-3">
                <TextField
                  multiline
                  label={t("executionUi.agentInstructions")}
                  value={executor.instruction}
                  onChange={handleInstructionChange}
                />
                <TextField
                  multiline
                  label={t("executionUi.systemPromptOptional")}
                  value={executor.systemPrompt ?? ""}
                  onChange={handleSystemPromptChange}
                />
                <p className="text-sm text-muted-foreground">
                  {t("executionUi.thisAdapterSupportsOneTextOrJson")}
                </p>
              </div>
            )}
            {executor?.kind === "builtin" && (
              <div className="space-y-3">
                <ChoiceField
                  label={t("executionUi.builtInOperation")}
                  options={[
                    { value: "identity", label: t("executionUi.passThrough") },
                    { value: "merge_text", label: t("executionUi.combineText") },
                    { value: "write_artifact", label: t("executionUi.writeFile") },
                    { value: "read_artifact", label: t("executionUi.readFileAsText") },
                    { value: "materialize_file", label: t("executionUi.materializeImportedFile") },
                  ]}
                  value={executor.name}
                  onChange={handleBuiltinChange}
                />
                {(executor.name === "write_artifact"
                  ? ["name", "mimeType"]
                  : executor.name === "merge_text"
                    ? ["separator"]
                    : executor.name === "materialize_file"
                      ? ["assetId"]
                      : []
                ).map((key) => {
                  const handleConfigurationChange: NonNullable<
                    React.ComponentProps<typeof TextField>["onChange"]
                  > = (value) =>
                    change({
                      executor: { ...executor, config: { ...executor.config, [key]: value } },
                    });

                  return (
                    <TextField
                      key={key}
                      label={
                        {
                          name: t("executionUi.filename"),
                          mimeType: t("executionUi.mimeType"),
                          separator: t("executionUi.textSeparator"),
                          assetId: t("executionUi.importedAssetId"),
                        }[key] ?? key
                      }
                      value={String(executor.config[key] ?? "")}
                      onChange={handleConfigurationChange}
                    />
                  );
                })}
              </div>
            )}
            <PortsEditor
              label={t("executionUi.inputPorts")}
              ports={draft.inputPorts}
              onChange={handleInputPortsChange}
            />
            <PortsEditor
              label={t("executionUi.outputPorts")}
              ports={draft.outputPorts}
              onChange={handleOutputPortsChange}
            />
            <details>
              <summary className="cursor-pointer font-medium">
                {t("executionUi.operationDefaults")}
              </summary>
              <div className="pt-3">
                <ExecutionOptionsEditor
                  node
                  agent={executor?.kind === "agent"}
                  value={draft.executionDefaults}
                  onChange={handleExecutionDefaultsChange}
                />
              </div>
            </details>
          </fieldset>
        ) : (
          <p className="py-12 text-center text-muted-foreground">
            {t("executionUi.selectOrCreateAnOperationToConfigure")}
          </p>
        )}
      </Card>
    </div>
  );
};
