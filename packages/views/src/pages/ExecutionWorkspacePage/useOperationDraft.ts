import { useTranslation } from "react-i18next";
import { useUpdate } from "@refinedev/core";
import type { Button } from "@repo/ui/button";
import {
  OperationRevisionSchema,
  type OperationRevision,
  type OperationExecutor,
} from "@repo/schemas";
import { useWorkspaceData } from "./useWorkspaceData";
import { newOperation } from "./_store";
import type { TextField } from "./TextField";
import type { ChoiceField } from "./ChoiceField";
import type { PortsEditor } from "./PortsEditor";
import type { ExecutionOptionsEditor } from "./ExecutionOptionsEditor";

export const useOperationDraft = () => {
  const { t } = useTranslation();
  const { state, store, operations, act, busy } = useWorkspaceData();

  const { mutateAsync } = useUpdate<OperationRevision>({ mutationOptions: { retry: false } });

  const draft = state.operationDraft;

  const change = (patch: Partial<OperationRevision>) => {
    if (draft) store.getState().patch({ operationDraft: { ...draft, ...patch } });
  };

  const executor = draft?.executor;

  const setBuiltin = (
    name: Extract<
      OperationExecutor,
      {
        kind: "builtin";
      }
    >["name"],
  ) => {
    if (!draft) return;
    const base = { cardinality: "one" as const, required: true, allowEmpty: false };
    change({
      executor: {
        kind: "builtin",
        name,
        config:
          name === "write_artifact"
            ? { name: "report.txt", mimeType: "text/plain" }
            : name === "merge_text"
              ? { separator: "\n\n" }
              : name === "materialize_file"
                ? { assetId: "" }
                : {},
      },
      inputPorts:
        name === "materialize_file"
          ? []
          : [
              {
                ...base,
                id: "input",
                valueType: name === "read_artifact" ? "artifact" : "text",
                cardinality: name === "merge_text" ? "many" : "one",
              },
            ],
      outputPorts: [
        {
          ...base,
          id: "output",
          valueType: name === "write_artifact" || name === "materialize_file" ? "artifact" : "text",
        },
      ],
    });
  };

  const handleCreateOperation: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    store.getState().patch({ operationDraft: newOperation() });

  const handleRetry: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () =>
    void operations.query.refetch();

  const handleSaveRevision: NonNullable<React.ComponentProps<typeof Button>["onClick"]> = () => {
    if (!draft) return;

    return void act(
      t("executionUi.saveOperation"),
      () =>
        mutateAsync({
          resource: "operations",
          id: draft.id,
          values: {
            apiVersion: 2,
            expectedRevision: draft.revision,
            operation: OperationRevisionSchema.parse({
              ...draft,
              revision: draft.revision + 1,
            }),
          },
        }),
      (response) => {
        store.getState().patch({
          operationDraft: response.data,
          notice: t("executionUi.savedOperation", { revision: response.data.revision }),
        });
        void operations.query.refetch();
      },
    );
  };

  const handleNameChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
    name,
  ) => change({ name });

  const handleExecutorChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> = (
    kind,
  ) => {
    if (kind === "builtin") setBuiltin("identity");
    else
      change({
        executor:
          kind === "script"
            ? {
                kind: "script",
                language: "javascript",
                source: 'console.log("Hello");',
                outputMode: "text",
              }
            : { kind: "agent", instruction: "", allowedTools: [] },
      });
  };

  const handleDescriptionChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
    description,
  ) => change({ description });

  const handleLanguageChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> = (
    language,
  ) => {
    if (executor?.kind !== "script") return;

    return change({
      executor: { ...executor, language: language as typeof executor.language },
    });
  };

  const handleOutputModeChange: NonNullable<
    React.ComponentProps<typeof ChoiceField>["onChange"]
  > = (outputMode) => {
    if (executor?.kind !== "script") return;

    return change({
      executor: {
        ...executor,
        outputMode: outputMode as typeof executor.outputMode,
      },
      ...(outputMode === "manifest"
        ? {}
        : {
            outputPorts: [
              {
                id: "output",
                valueType: outputMode as "text" | "json",
                cardinality: "one",
                required: true,
                allowEmpty: false,
              },
            ],
          }),
    });
  };

  const handleSourceChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
    source,
  ) => {
    if (executor?.kind !== "script") return;

    return change({ executor: { ...executor, source } });
  };

  const handleInstructionChange: NonNullable<React.ComponentProps<typeof TextField>["onChange"]> = (
    instruction,
  ) => {
    if (executor?.kind !== "agent") return;

    return change({ executor: { ...executor, instruction } });
  };

  const handleSystemPromptChange: NonNullable<
    React.ComponentProps<typeof TextField>["onChange"]
  > = (systemPrompt) => {
    if (executor?.kind !== "agent") return;

    return change({ executor: { ...executor, systemPrompt: systemPrompt || undefined } });
  };

  const handleBuiltinChange: NonNullable<React.ComponentProps<typeof ChoiceField>["onChange"]> = (
    value,
  ) => {
    if (executor?.kind !== "builtin") return;

    return setBuiltin(value as typeof executor.name);
  };

  const handleInputPortsChange: NonNullable<
    React.ComponentProps<typeof PortsEditor>["onChange"]
  > = (inputPorts) => change({ inputPorts });

  const handleOutputPortsChange: NonNullable<
    React.ComponentProps<typeof PortsEditor>["onChange"]
  > = (outputPorts) => change({ outputPorts });

  const handleExecutionDefaultsChange: NonNullable<
    React.ComponentProps<typeof ExecutionOptionsEditor>["onChange"]
  > = (executionDefaults) => change({ executionDefaults });

  return {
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
  };
};
