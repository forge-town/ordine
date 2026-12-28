import { useEffect } from "react";
import { useForm } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { useCreate, useCustomMutation, useUpdate } from "@refinedev/core";
import { type Distillation } from "@repo/schemas";
import { ResourceName } from "../../constants";
import { useSearch } from "@tanstack/react-router";
import type { DistillationStudioSearch } from "./searchParams";
import {
  buildDistillationPayload,
  type DistillationFormValues,
  type DistillationSubmitDependencies,
  useDistillationStudioPageStore,
} from "./_store";
import { type DistillationFormProps } from "./distillationFormTypes";

export const useDistillationForm = (props: DistillationFormProps) => {
  const { existingDistillation } = props;

  const { t } = useTranslation();

  const search = useSearch({ strict: false }) as DistillationStudioSearch;

  const existingDistillationId = search.distillationId ?? "";

  const store = useDistillationStudioPageStore();

  const submissionMode = useStore(store, (s) => s.submissionMode);

  const distillationFormControl = useStore(store, (s) => s.distillationFormControl);

  const handleLoadDistillation = useStore(store, (s) => s.handleLoadDistillation);

  const handleSaveDraftButtonClick = useStore(store, (s) => s.handleSaveDraftButtonClick);

  const handleRunButtonClick = useStore(store, (s) => s.handleRunButtonClick);

  const { mutateAsync: createDistillation } = useCreate();

  const { mutateAsync: updateDistillation } = useUpdate();

  const { mutateAsync: runDistillation } = useCustomMutation();

  const form = useForm<DistillationFormValues>({
    formControl: distillationFormControl.formControl,
  });

  const submitDependencies: DistillationSubmitDependencies = {
    persistDistillation: async ({ values, mode, existingDistillationId }) => {
      const payload = buildDistillationPayload(values);
      if (existingDistillationId) {
        const updated = await updateDistillation({
          resource: ResourceName.distillations,
          id: existingDistillationId,
          values:
            mode === "run"
              ? {
                  ...payload,
                  status: "draft",
                  inputSnapshot: null,
                  result: null,
                }
              : payload,
        });

        return updated.data as Distillation;
      }

      const created = await createDistillation({
        resource: ResourceName.distillations,
        values: {
          id: crypto.randomUUID(),
          ...payload,
          status: "draft",
          inputSnapshot: null,
          result: null,
        },
      });

      return created.data as Distillation;
    },
    runDistillation: async (distillationId) => {
      const executed = await runDistillation({
        url: "distillations/run",
        method: "post",
        values: { id: distillationId },
      });

      return (executed.data ?? null) as Distillation | null;
    },
  };

  useEffect(() => {
    const fallbackTitle = search.sourceLabel
      ? `${t("distillations.defaultTitlePrefix")} ${search.sourceLabel}`
      : t("distillations.defaultUntitled");
    handleLoadDistillation(
      {
        distillationId: existingDistillationId,
        fallbackTitle,
        searchSourceType: search.sourceType,
        searchSourceId: search.sourceId,
        searchSourceLabel: search.sourceLabel,
        searchMode: search.mode,
      },
      existingDistillation,
    );
  }, [
    existingDistillationId,
    existingDistillation,
    handleLoadDistillation,
    search.sourceType,
    search.sourceId,
    search.sourceLabel,
    search.mode,
    t,
  ]);

  const isBusy = form.formState.isSubmitting;

  const handleSaveButtonClick = () => {
    void handleSaveDraftButtonClick(existingDistillationId, submitDependencies);
  };

  const handleRunSubmitButtonClick = () => {
    void handleRunButtonClick(existingDistillationId, submitDependencies);
  };

  return {
    t,
    existingDistillationId,
    submissionMode,
    form,
    isBusy,
    handleSaveButtonClick,
    handleRunSubmitButtonClick,
  };
};
