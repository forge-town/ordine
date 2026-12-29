import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { useList, useOne, useUpdate } from "@refinedev/core";
import { ResultAsync } from "neverthrow";
import { ResourceName } from "../../../constants";
import { toastStore } from "../../../store/toastStore";
import type {
  AgentMode,
  ObjectType,
  Operation,
  OperationExecutorType,
  ScriptOutputMode,
  InputPort,
  OutputItem,
  Skill,
} from "@repo/schemas";
import {
  OperationPortFieldsSchema,
  cloneOperationPorts,
} from "../../../components/OperationPortsEditor";
import {
  EXECUTOR_ICONS,
  AGENT_MODE_ICONS,
  OBJECT_TYPE_ICONS,
  parseExecutorDefaults,
  buildConfig,
  toggleObjectType,
} from "../../../lib/operationExecutorConfig";
import type { CanvasOperationPropertiesFormProps } from "./canvasExecutorConfig";

export const useCanvasOperationForm = (props: CanvasOperationPropertiesFormProps) => {
  const { operationId, onOperationUpdated } = props;

  const { t } = useTranslation();

  const { result: operationResult, query: operationQuery } = useOne<Operation>({
    resource: ResourceName.operations,
    id: operationId,
  });

  const { result: skillsResult, query: skillsQuery } = useList<Skill>({
    resource: ResourceName.skills,
  });

  const { mutateAsync: updateOpMutate } = useUpdate();

  const operation = operationResult;

  const skills = skillsResult.data;

  const isLoading = operationQuery?.isLoading || skillsQuery?.isLoading;

  // Local form state derived from operation
  const [name, setName] = useState("");

  const [description, setDescription] = useState("");

  const [acceptedObjectTypes, setAcceptedObjectTypes] = useState<ObjectType[]>([
    "file",
    "folder",
    "github-project",
  ]);

  const [executorType, setExecutorType] = useState<OperationExecutorType>("agent");

  const [agentMode, setAgentMode] = useState<AgentMode>("skill");

  const [skillId, setSkillId] = useState("");

  const [promptText, setPromptText] = useState("");

  const [scriptCommand, setScriptCommand] = useState("");

  const [scriptLanguage, setScriptLanguage] = useState<"bash" | "python" | "javascript">("bash");

  const [scriptOutputMode, setScriptOutputMode] = useState<ScriptOutputMode>();

  const [inputPorts, setInputPorts] = useState<InputPort[]>([]);

  const [outputPorts, setOutputPorts] = useState<OutputItem[]>([]);

  const portsValid = OperationPortFieldsSchema.safeParse({
    inputs: inputPorts,
    outputs: outputPorts,
  }).success;

  const [hasChanges, setHasChanges] = useState(false);

  const [isSaving, setIsSaving] = useState(false);

  // Initialize form when operation loads or changes
  useEffect(() => {
    if (operation) {
      setName(operation.name);
      setDescription(operation.description ?? "");
      setAcceptedObjectTypes(
        Array.isArray(operation.acceptedObjectTypes)
          ? [...operation.acceptedObjectTypes]
          : ["file", "folder", "github-project"],
      );
      const defaults = parseExecutorDefaults(operation.config);
      setExecutorType(defaults.executorType);
      setAgentMode(defaults.agentMode);
      setSkillId(defaults.skillId);
      setPromptText(defaults.promptText);
      setScriptCommand(defaults.scriptCommand);
      setScriptLanguage(defaults.scriptLanguage);
      setScriptOutputMode(defaults.scriptOutputMode);
      const ports = cloneOperationPorts(operation.config);
      setInputPorts(ports.inputs);
      setOutputPorts(ports.outputs);
      setHasChanges(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [operation?.id]);

  const markChanged = useCallback(() => setHasChanges(true), []);

  const handleNameChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setName(event.target.value);
      markChanged();
    },
    [markChanged],
  );

  const handleDescriptionChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setDescription(event.target.value);
      markChanged();
    },
    [markChanged],
  );

  const handleObjectTypeToggle = useCallback(
    (type: ObjectType) => {
      setAcceptedObjectTypes((prev) => toggleObjectType(prev, type));
      markChanged();
    },
    [markChanged],
  );

  const handleExecutorTypeChange = useCallback(
    (value: OperationExecutorType) => {
      setExecutorType(value);
      markChanged();
    },
    [markChanged],
  );

  const handleAgentModeChange = useCallback(
    (value: AgentMode) => {
      setAgentMode(value);
      markChanged();
    },
    [markChanged],
  );

  const handleSkillChange = useCallback(
    (value: string | null) => {
      if (value) {
        setSkillId(value);
        markChanged();
      }
    },
    [markChanged],
  );

  const handlePromptChange = useCallback(
    (event: React.ChangeEvent<HTMLTextAreaElement>) => {
      setPromptText(event.target.value);
      markChanged();
    },
    [markChanged],
  );

  const handleScriptCommandChange = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      setScriptCommand(event.target.value);
      markChanged();
    },
    [markChanged],
  );

  const handleScriptLanguageChange = useCallback(
    (value: string | null) => {
      if (value) {
        setScriptLanguage(value as "bash" | "python" | "javascript");
        markChanged();
      }
    },
    [markChanged],
  );

  const handleOutputModeChange = (value: string | null) => {
    if (value === "text" || value === "json" || value === "manifest") {
      setScriptOutputMode(value);
      markChanged();
    }
  };

  const handleSave = useCallback(async (): Promise<boolean> => {
    if (!operation) return true;
    if (!hasChanges) return true;
    if (isSaving || !name.trim() || !portsValid || (executorType === "script" && !scriptOutputMode))
      return false;
    setIsSaving(true);
    const config = buildConfig(
      {
        executorType,
        agentMode,
        skillId,
        promptText,
        scriptCommand,
        scriptLanguage,
        scriptOutputMode,
      },
      operation.config.executor,
    );
    const result = await ResultAsync.fromPromise(
      updateOpMutate({
        resource: ResourceName.operations,
        id: operationId,
        values: {
          name,
          description: description || null,
          config: {
            ...operation.config,
            ...config,
            inputs: inputPorts,
            outputs: outputPorts,
          },
          acceptedObjectTypes,
        },
      }),
      (e) => (e instanceof Error ? e.message : String(e)),
    );
    setIsSaving(false);
    if (result.isErr()) {
      toastStore.getState().addToast({
        type: "error",
        title: t("canvas.saveFailed"),
        description: result.error,
      });

      return false;
    }
    setHasChanges(false);
    if (result.value.data) {
      const updated = result.value.data as Operation;
      setName(updated.name);
      setDescription(updated.description ?? "");
      setAcceptedObjectTypes(
        Array.isArray(updated.acceptedObjectTypes)
          ? [...updated.acceptedObjectTypes]
          : ["file", "folder", "github-project"],
      );
      const defaults = parseExecutorDefaults(updated.config);
      setExecutorType(defaults.executorType);
      setAgentMode(defaults.agentMode);
      setSkillId(defaults.skillId);
      setPromptText(defaults.promptText);
      setScriptCommand(defaults.scriptCommand);
      setScriptLanguage(defaults.scriptLanguage);
      setScriptOutputMode(defaults.scriptOutputMode);
      const ports = cloneOperationPorts(updated.config);
      setInputPorts(ports.inputs);
      setOutputPorts(ports.outputs);
      if (onOperationUpdated) {
        onOperationUpdated(updated);
      }
    }

    return true;
  }, [
    operation,
    operationId,
    name,
    description,
    executorType,
    agentMode,
    skillId,
    promptText,
    scriptCommand,
    scriptLanguage,
    scriptOutputMode,
    inputPorts,
    outputPorts,
    portsValid,
    acceptedObjectTypes,
    updateOpMutate,
    onOperationUpdated,
    hasChanges,
    isSaving,
    t,
  ]);

  const handleInputsChange = (ports: InputPort[]) => {
    setInputPorts(ports);
    markChanged();
  };

  const handleOutputsChange = (ports: OutputItem[]) => {
    setOutputPorts(ports);
    markChanged();
  };

  const OBJECT_TYPE_OPTIONS: { value: ObjectType; label: string; icon: React.ElementType }[] = [
    { value: "file", label: t("operations.objectTypeFile"), icon: OBJECT_TYPE_ICONS.file },
    { value: "folder", label: t("operations.objectTypeFolder"), icon: OBJECT_TYPE_ICONS.folder },
    {
      value: "github-project",
      label: t("operations.objectTypeProject"),
      icon: OBJECT_TYPE_ICONS["github-project"],
    },
    { value: "prompt", label: t("operations.objectTypePrompt"), icon: OBJECT_TYPE_ICONS.prompt },
  ];

  const EXECUTOR_TYPE_OPTIONS = [
    {
      value: "agent" as const,
      label: "Agent",
      icon: EXECUTOR_ICONS.agent,
      description: t("operations.executorAgentDesc"),
    },
    {
      value: "script" as const,
      label: "Script",
      icon: EXECUTOR_ICONS.script,
      description: t("operations.executorScriptDesc"),
    },
  ];

  const AGENT_MODE_OPTIONS = [
    {
      value: "skill" as const,
      label: "Skill",
      icon: AGENT_MODE_ICONS.skill,
      description: t("operations.agentModeSkillDesc"),
    },
    {
      value: "prompt" as const,
      label: "Prompt",
      icon: AGENT_MODE_ICONS.prompt,
      description: t("operations.agentModePromptDesc"),
    },
  ];

  return {
    t,
    operation,
    skills,
    isLoading,
    name,
    description,
    acceptedObjectTypes,
    executorType,
    agentMode,
    skillId,
    promptText,
    scriptCommand,
    scriptLanguage,
    scriptOutputMode,
    inputPorts,
    outputPorts,
    portsValid,
    hasChanges,
    isSaving,
    handleNameChange,
    handleDescriptionChange,
    handleObjectTypeToggle,
    handleExecutorTypeChange,
    handleAgentModeChange,
    handleSkillChange,
    handlePromptChange,
    handleScriptCommandChange,
    handleScriptLanguageChange,
    handleOutputModeChange,
    handleSave,
    handleInputsChange,
    handleOutputsChange,
    OBJECT_TYPE_OPTIONS,
    EXECUTOR_TYPE_OPTIONS,
    AGENT_MODE_OPTIONS,
  };
};
