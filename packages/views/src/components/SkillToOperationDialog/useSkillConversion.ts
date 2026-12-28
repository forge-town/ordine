import { activeWorkspaceId } from "../../hooks/useWorkspace";
import { useMemo, useState } from "react";
import { useFieldArray, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ResultAsync } from "neverthrow";
import { useTranslation } from "react-i18next";
import { useNavigate } from "@tanstack/react-router";
import { useCreate, useOne } from "@refinedev/core";
import { type DraftOperation } from "@repo/schemas";
import { ResourceName } from "../../constants";
import { toastStore } from "../../store/toastStore";
import { useAnalyzeSkill } from "./useAnalyzeSkill";
import { type StepFormValues } from "./SkillStepListEditor";
import { templateContentTypes, formSchema, type FormValues } from "./skillOperationForm";
import { type SkillToOperationDialogProps } from "./SkillToOperationDialog";

export const useSkillConversion = (props: SkillToOperationDialogProps) => {
  const { open, skillId, onClose } = props;

  const { t } = useTranslation();

  const navigate = useNavigate();

  const { mutateAsync: createOperation } = useCreate();

  const { mutateAsync: createPipeline } = useCreate();

  const [isBusy, setIsBusy] = useState(false);

  const { result: analysisResult, query: analysisQuery } = useAnalyzeSkill(skillId, open);

  const { result: draftResult, query: draftQuery } = useOne<DraftOperation>({
    resource: ResourceName.skillDraftOperations,
    id: skillId ?? "",
    queryOptions: {
      enabled: open && !!skillId,
    },
  });

  const formValues = useMemo<FormValues>(
    () =>
      draftResult
        ? {
            name: draftResult.name,
            description: draftResult.description ?? "",
            outputs: [],
          }
        : {
            name: "",
            description: "",
            outputs: [],
          },
    [draftResult],
  );

  const form = useForm<FormValues>({
    resolver: zodResolver(formSchema),
    values: formValues,
  });

  const { fields, append, remove } = useFieldArray({
    control: form.control,
    name: "outputs",
  });

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      onClose();
    }
  };

  const handleClose = onClose;

  const handleAddOutput = () => {
    append({ name: "", contentType: templateContentTypes[0] });
  };

  const handleRemoveOutput = (index: number) => {
    remove(index);
  };

  const handleSubmit = async (values: FormValues) => {
    if (!draftResult || !skillId) return;

    setIsBusy(true);

    const opResult = await ResultAsync.fromPromise(
      createOperation({
        resource: ResourceName.operations,
        values: {
          workspaceId: activeWorkspaceId(),
          id: crypto.randomUUID(),
          name: values.name,
          description: values.description,
          config: {
            executor: draftResult.config.executor,
            inputs: draftResult.config.inputs,
            outputs: values.outputs.map((o) => ({ ...o, templateIds: [] })),
          },
          acceptedObjectTypes: draftResult.acceptedObjectTypes,
          sourceSkillId: skillId,
        },
      }),
      () => "create-operation-failed" as const,
    );

    opResult.match(
      (result) => {
        toastStore.getState().addToast({
          type: "success",
          title: t("skills.createOperation.success"),
        });

        onClose();

        const newOperationId = (result.data as { id: string }).id;
        void navigate({
          to: "/pipelines/operations/$operationId",
          params: { operationId: newOperationId },
        });
      },
      () => {
        toastStore.getState().addToast({
          type: "error",
          title: t("skills.createOperation.error"),
        });
      },
    );

    setIsBusy(false);
  };

  const handleSaveAsOperations = async (values: StepFormValues) => {
    if (!skillId) return;

    setIsBusy(true);

    const succeeded: number[] = [];
    const failed: number[] = [];

    for (const [index, step] of values.steps.entries()) {
      const result = await ResultAsync.fromPromise(
        createOperation({
          resource: ResourceName.operations,
          values: {
            workspaceId: activeWorkspaceId(),
            id: crypto.randomUUID(),
            name: step.name,
            description: step.description,
            config: {
              executor: {
                type: "agent",
                agentMode: "prompt",
                systemPrompt: step.description,
              },
              inputs: [],
              outputs: step.suggestedOutputs.map((o) => ({
                ...o,
                templateIds: [],
              })),
            },
            acceptedObjectTypes: ["file", "folder", "github-project", "prompt"],
            sourceSkillId: skillId,
          },
        }),
        () => "create-operation-failed" as const,
      );

      if (result.isOk()) {
        succeeded.push(index);
      } else {
        failed.push(index);
      }
    }

    if (failed.length === 0) {
      toastStore.getState().addToast({
        type: "success",
        title: t("skills.createOperation.saveAsOperationsSuccess"),
      });
      onClose();
    } else if (succeeded.length > 0) {
      toastStore.getState().addToast({
        type: "error",
        title: t("skills.createOperation.saveAsOperationsPartialSuccess", {
          succeeded: succeeded.length,
          total: values.steps.length,
        }),
      });
      onClose();
    } else {
      toastStore.getState().addToast({
        type: "error",
        title: t("skills.createOperation.saveAsOperationsError"),
      });
    }

    setIsBusy(false);
  };

  const handleGeneratePipeline = async (values: StepFormValues) => {
    if (!skillId) return;

    setIsBusy(true);

    const operationIds = values.steps.map(() => crypto.randomUUID());

    const pendingOperations = values.steps.map((step, index) => ({
      id: operationIds[index],
      name: step.name,
      description: step.description,
      config: {
        executor: {
          type: "agent",
          agentMode: "prompt",
          systemPrompt: step.description,
        },
        inputs: [],
        outputs: step.suggestedOutputs.map((o) => ({
          ...o,
          templateIds: [],
        })),
      },
      acceptedObjectTypes: ["file", "folder", "github-project", "prompt"],
      sourceSkillId: skillId,
    }));

    const nodes = values.steps.map((step, index) => ({
      id: `op-node-${index}`,
      type: "operation" as const,
      position: { x: index * 400, y: 0 },
      data: {
        nodeType: "operation" as const,
        label: step.name,
        operationId: operationIds[index],
        operationName: step.name,
        status: "idle",
      },
    }));

    const edges = values.steps.slice(0, -1).map((_, index) => ({
      id: `edge-${index}`,
      source: `op-node-${index}`,
      target: `op-node-${index + 1}`,
      sourceHandle: null,
      targetHandle: null,
    }));

    const pipelineResult = await ResultAsync.fromPromise(
      createPipeline({
        resource: ResourceName.pipelines,
        values: {
          workspaceId: activeWorkspaceId(),
          id: crypto.randomUUID(),
          name: `${values.steps[0]?.name ?? "Skill"} Pipeline`,
          description: `Pipeline generated from skill: ${skillId}`,
          tags: ["skill-generated"],
          timeoutMs: null,
          nodes,
          edges,
          pendingOperations,
        },
      }),
      () => "create-pipeline-failed" as const,
    );

    pipelineResult.match(
      (result) => {
        toastStore.getState().addToast({
          type: "success",
          title: t("skills.createOperation.generatePipelineSuccess"),
        });

        onClose();

        const newPipelineId = (result.data as { id: string }).id;
        void navigate({
          to: "/pipelines/$pipelineId",
          params: { pipelineId: newPipelineId },
        });
      },
      () => {
        toastStore.getState().addToast({
          type: "error",
          title: t("skills.createOperation.generatePipelineError"),
        });
      },
    );

    setIsBusy(false);
  };

  const isAnalysisLoading = analysisQuery?.isLoading;

  const isDraftLoading = draftQuery?.isLoading;

  const isMultiStep = analysisResult?.skillType === "multi-step";

  return {
    t,
    isBusy,
    analysisResult,
    form,
    fields,
    handleOpenChange,
    handleClose,
    handleAddOutput,
    handleRemoveOutput,
    handleSubmit,
    handleSaveAsOperations,
    handleGeneratePipeline,
    isAnalysisLoading,
    isDraftLoading,
    isMultiStep,
  };
};
