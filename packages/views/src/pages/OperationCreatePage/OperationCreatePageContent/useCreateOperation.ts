import { activeWorkspaceId } from "../../../hooks/useWorkspace";
import { useNavigate } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslation } from "react-i18next";
import { useCreate, useList } from "@refinedev/core";
import { ResourceName } from "../../../constants";
import { type Skill, type ObjectType } from "@repo/schemas";
import { useStore } from "zustand";
import { useOperationCreatePageStore } from "../_store";
import {
  EXECUTOR_ICONS,
  AGENT_MODE_ICONS,
  OBJECT_TYPE_ICONS,
  createFormSchema,
  buildConfig,
  type CreateFormValues,
} from "./createOperationConfig";

export const useCreateOperation = () => {
  const { result: skillsResult, query: skillsQuery } = useList<Skill>({
    resource: ResourceName.skills,
  });

  const skills = skillsResult.data;

  const { t } = useTranslation();

  const navigate = useNavigate();

  const form = useForm<CreateFormValues>({
    resolver: zodResolver(createFormSchema),
    defaultValues: {
      name: "",
      description: "",
      acceptedObjectTypes: ["file", "folder", "github-project"],
      executorType: "agent" as const,
      agentMode: "skill" as const,
      skillId: "",
      promptText: "",
      scriptCommand: "",
      scriptLanguage: "bash" as const,
      scriptOutputMode: "text" as const,
    },
  });

  const executorType = form.watch("executorType");

  const agentMode = form.watch("agentMode");

  const store = useOperationCreatePageStore();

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

  const { mutateAsync: createOpMutate } = useCreate();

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
  ];

  const handleCancel = () => {
    void navigate({ to: "/pipelines/operations" });
  };

  const onSubmit = async (values: CreateFormValues) => {
    const result = await createOpMutate({
      resource: ResourceName.operations,
      values: {
        workspaceId: activeWorkspaceId(),
        id: `op-${Date.now()}`,
        name: values.name,
        description: values.description || null,
        config: buildConfig(values),
        acceptedObjectTypes: values.acceptedObjectTypes,
      },
    });
    const created = result.data;
    if (created) {
      void navigate({
        to: "/pipelines/operations/$operationId",
        params: { operationId: (created as { id: string }).id },
      });
    }
  };

  return {
    skillsQuery,
    skills,
    t,
    form,
    executorType,
    agentMode,
    skillOpen,
    handleSkillSelectOpenChange,
    handleSkillSelectTriggerClick,
    scriptLangOpen,
    handleScriptLangSelectOpenChange,
    handleScriptLangSelectTriggerClick,
    EXECUTOR_TYPE_OPTIONS,
    AGENT_MODE_OPTIONS,
    OBJECT_TYPE_OPTIONS,
    handleCancel,
    onSubmit,
  };
};
