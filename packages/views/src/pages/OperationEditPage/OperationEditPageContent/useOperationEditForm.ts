import { useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { useInvalidate, useUpdate } from "@refinedev/core";
import { ResourceName } from "../../../constants";
import { type ObjectType } from "@repo/schemas";
import { useStore } from "zustand";
import { useOperationEditPageStore } from "../_store";
import { cloneOperationPorts } from "../../../components/OperationPortsEditor";
import {
  EXECUTOR_ICONS,
  AGENT_MODE_ICONS,
  OBJECT_TYPE_ICONS,
  buildConfig,
  parseExecutorDefaults,
} from "../../../lib/operationExecutorConfig";
import {
  editFormSchema,
  type EditFormValues,
  type OperationEditFormProps,
} from "./editOperationConfig";

export const useOperationEditForm = (props: OperationEditFormProps) => {
  const { operation, skills } = props;

  const { t } = useTranslation();

  const navigate = useNavigate();

  const { mutateAsync: updateOpMutate } = useUpdate();

  const invalidate = useInvalidate();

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

  const OBJECT_TYPE_OPTIONS: {
    value: ObjectType;
    label: string;
    icon: React.ElementType;
  }[] = [
    {
      value: "file",
      label: t("operations.objectTypeFile"),
      icon: OBJECT_TYPE_ICONS.file,
    },
    {
      value: "folder",
      label: t("operations.objectTypeFolder"),
      icon: OBJECT_TYPE_ICONS.folder,
    },
    {
      value: "github-project",
      label: t("operations.objectTypeProject"),
      icon: OBJECT_TYPE_ICONS["github-project"],
    },
    {
      value: "prompt",
      label: t("operations.objectTypePrompt"),
      icon: OBJECT_TYPE_ICONS.prompt,
    },
  ];

  const defaults = parseExecutorDefaults(operation.config);
  const form = useForm<EditFormValues>({
    resolver: zodResolver(editFormSchema),
    defaultValues: {
      name: operation.name,
      description: operation.description ?? "",
      acceptedObjectTypes: Array.isArray(operation.acceptedObjectTypes)
        ? [...operation.acceptedObjectTypes]
        : ["file", "folder", "github-project"],
      ...cloneOperationPorts(operation.config),
      ...defaults,
      scriptOutputMode: defaults.scriptOutputMode ?? "",
    },
  });

  const executorType = form.watch("executorType");

  const agentMode = form.watch("agentMode");

  const acceptedObjectTypes = form.watch("acceptedObjectTypes");

  const selectedSkillId = form.watch("skillId");

  const scriptLanguage = form.watch("scriptLanguage");

  const editableOutputs = form.watch("outputs");

  const selectedSkill = skills.find((skill) => skill.id === selectedSkillId);

  const inputs = form.watch("inputs");

  const store = useOperationEditPageStore();

  const skillOpen = useStore(store, (s) => s.skillOpen);

  const handleSkillSelectOpenChange = useStore(store, (s) => s.handleSkillSelectOpenChange);

  const handleSkillSelectTriggerClick = useStore(store, (s) => s.handleSkillSelectTriggerClick);

  const scriptLangOpen = useStore(store, (s) => s.scriptLangOpen);

  const handleScriptLangSelectOpenChange = useStore(
    store,
    (s) => s.handleScriptLangSelectOpenChange,
  );

  const handleScriptLangSelectTriggerClick = useStore(
    store,
    (s) => s.handleScriptLangSelectTriggerClick,
  );

  const getObjectTypeLabel = (type: ObjectType) =>
    OBJECT_TYPE_OPTIONS.find((option) => option.value === type)?.label ?? type;

  const handleCancel = () => {
    void navigate({
      to: "/pipelines/operations/$operationId",
      params: { operationId: operation.id },
    });
  };

  const onSubmit = async (values: EditFormValues) => {
    await updateOpMutate({
      resource: ResourceName.operations,
      id: operation.id,
      values: {
        name: values.name,
        description: values.description || null,
        config: {
          ...operation.config,
          ...buildConfig(
            { ...values, scriptOutputMode: values.scriptOutputMode || undefined },
            operation.config.executor,
          ),
          inputs: values.inputs,
          outputs: values.outputs,
        },
        acceptedObjectTypes: values.acceptedObjectTypes,
      },
    });
    await invalidate({
      resource: ResourceName.operations,
      id: operation.id,
      invalidates: ["detail"],
    });
    void navigate({
      to: "/pipelines/operations/$operationId",
      params: { operationId: operation.id },
    });
  };

  return {
    t,
    EXECUTOR_TYPE_OPTIONS,
    AGENT_MODE_OPTIONS,
    OBJECT_TYPE_OPTIONS,
    form,
    executorType,
    agentMode,
    acceptedObjectTypes,
    scriptLanguage,
    editableOutputs,
    selectedSkill,
    inputs,
    skillOpen,
    handleSkillSelectOpenChange,
    handleSkillSelectTriggerClick,
    scriptLangOpen,
    handleScriptLangSelectOpenChange,
    handleScriptLangSelectTriggerClick,
    getObjectTypeLabel,
    handleCancel,
    onSubmit,
  };
};
