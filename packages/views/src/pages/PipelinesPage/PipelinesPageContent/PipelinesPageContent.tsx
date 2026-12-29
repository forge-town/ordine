import { useWorkspaceFilters } from "../../../hooks/useWorkspace";
import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { GitBranch, Layers, Plus } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ResultAsync } from "neverthrow";
import { Button } from "@repo/ui/button";
import { useCreate, useCustomMutation, useList } from "@refinedev/core";
import {
  ExecutionOverridesSchema,
  ExecutionPortValuesSchema,
  PipelineDefinitionSchema,
  RunRequestInputSchema,
  RunRequestReceiptSchema,
  type ExecutionJobSummary,
  type PipelineAsset,
  type PipelineData,
  type Routine,
  type RunRequestReceipt,
} from "@repo/schemas";
import { useStore } from "zustand";
import { ResourceName } from "../../../constants";
import { PageLoadingState } from "../../../components/PageLoadingState";
import { PageHeader } from "../../../components/PageHeader";
import { ScheduleEditor } from "../../../components/ScheduleEditor";
import { Chip, SearchInput } from "../../../components/primitives";
import { useSelectableLocalRuntimes } from "../../CanvasPage/utils/useSelectableLocalRuntimes";
import { toastStore } from "../../../store/toastStore";
import { usePipelinesPageStore } from "../_store";
import { PipelineCard } from "../PipelineCard";
import { buildPipelineMetrics, filterPipelines } from "../pipelineMetrics";
import { sidebarStore } from "../../../store/sidebarStore";

const filterKeys = ["all", "savedSkills", "drafts", "scheduled"] as const;

export const PipelinesPageContent = () => {
  const { t } = useTranslation();
  const { result: pipelinesResult, query: pipelinesQuery } = useList<PipelineData>({
    filters: useWorkspaceFilters(),
    resource: ResourceName.pipelines,
  });
  const pipelinesData = pipelinesResult?.data;
  const pipelines = pipelinesData ?? [];
  const { result: assetsResult } = useList<PipelineAsset>({
    resource: ResourceName.pipelineAssets,
  });
  const { result: jobsResult } = useList<ExecutionJobSummary>({
    dataProviderName: "execution",
    resource: "job-summaries",
    pagination: { mode: "off" },
    queryOptions: {
      retry: false,
      refetchOnWindowFocus: false,
      refetchInterval: (query) => (query.state.status === "error" ? false : 5000),
    },
  });
  const { result: routinesResult, query: routinesQuery } = useList<Routine>({
    resource: ResourceName.routines,
  });
  const store = usePipelinesPageStore();
  const search = useStore(store, (s) => s.search);
  const selectedTags = useStore(store, (s) => s.selectedTags);
  const activeFilter = useStore(store, (s) => s.activeFilter);
  const currentWorkspaceId = useStore(sidebarStore, (s) => s.currentWorkspaceId);
  const handleSearchInputChange = useStore(store, (s) => s.handleSearchInputChange);
  const handleClearSearchButtonClick = useStore(store, (s) => s.handleClearSearchButtonClick);
  const handleTagBadgeClick = useStore(store, (s) => s.handleTagBadgeClick);
  const handleClearTagsButtonClick = useStore(store, (s) => s.handleClearTagsButtonClick);
  const handleFilterChange = useStore(store, (s) => s.handleFilterChange);
  const navigate = useNavigate();
  const { mutateAsync: createPipelineMutate } = useCreate();
  const { mutateAsync: publishCanvasMutate } = useCustomMutation({
    mutationOptions: { retry: false },
  });
  const { mutateAsync: createExecutionMutate } = useCreate<RunRequestReceipt>({
    mutationOptions: { retry: false },
  });
  const selectableRuntimes = useSelectableLocalRuntimes();
  const [schedulePipelineId, setSchedulePipelineId] = useState<string | null>(null);
  const [playingPipelineId, setPlayingPipelineId] = useState<string | null>(null);
  const metricsByPipeline = useMemo(
    () =>
      buildPipelineMetrics(
        (pipelinesData ?? []).map((pipeline) => pipeline.id),
        jobsResult.data,
        assetsResult.data,
        routinesResult.data,
      ),
    [assetsResult.data, jobsResult.data, pipelinesData, routinesResult.data],
  );

  const allTags = useMemo(() => {
    const items = pipelinesData ?? [];
    const tagSet = new Set<string>();
    for (const p of items) {
      for (const tag of p.tags) tagSet.add(tag);
    }

    return [...tagSet].sort();
  }, [pipelinesData]);

  const filterCounts = useMemo(() => {
    const items = pipelinesData ?? [];

    return {
      all: items.length,
      drafts: items.filter((pipeline) => pipeline.status === "draft").length,
      savedSkills: items.filter(
        (pipeline) => metricsByPipeline.get(pipeline.id)?.isSavedSkill === true,
      ).length,
      scheduled: items.filter(
        (pipeline) => metricsByPipeline.get(pipeline.id)?.isScheduled === true,
      ).length,
    };
  }, [metricsByPipeline, pipelinesData]);

  const filtered = useMemo(() => {
    return filterPipelines({
      pipelines: pipelinesData ?? [],
      metricsByPipeline,
      search,
      selectedTags,
      currentWorkspaceId,
      activeFilter,
    });
  }, [activeFilter, currentWorkspaceId, metricsByPipeline, pipelinesData, search, selectedTags]);

  const handleCreate = async () => {
    const id = `pipeline-${Date.now()}`;
    const now = new Date();
    const newPipeline: PipelineData = {
      id,
      name: t("pipelines.createNew"),
      description: t("pipelines.newPipelineDescription"),
      sharedContext: "",
      tags: [],
      createdAt: now,
      updatedAt: now,
      timeoutMs: null,
      workspaceId: currentWorkspaceId,
      status: "draft",
      version: 1,
      nodes: [],
      edges: [],
    };
    const result = await createPipelineMutate({
      resource: ResourceName.pipelines,
      values: newPipeline,
      successNotification: false,
      errorNotification: { type: "error", message: t("pipelines.creationFailed") },
    });
    const saved = result.data as PipelineData;
    void navigate({ to: "/canvas", search: { id: saved.id } });
  };

  const handleCreateClick = () => void handleCreate();
  const handlePlayPipeline = async (pipeline: PipelineData) => {
    if (playingPipelineId) return;
    setPlayingPipelineId(pipeline.id);

    const needsFallbackRuntime = pipeline.nodes.some(
      (node) =>
        node.data.nodeType === "operation" && !node.data.executionOverrides?.runtimeConfigId,
    );
    const defaultRuntimeId = selectableRuntimes[0]?.id;
    const executionOverrides =
      needsFallbackRuntime && defaultRuntimeId ? { runtimeConfigId: defaultRuntimeId } : {};

    const result = await ResultAsync.fromPromise(
      (async () => {
        const publishedResponse = await publishCanvasMutate({
          url: "execution/publish-canvas",
          method: "post",
          values: { pipelineId: pipeline.id, executionOverrides },
        });
        const publishedPayload = publishedResponse.data as {
          pipeline: unknown;
          inputs?: unknown;
          executionOverrides?: unknown;
        };
        const publishedPipeline = PipelineDefinitionSchema.parse(publishedPayload.pipeline);
        const request = RunRequestInputSchema.parse({
          apiVersion: 2,
          requestId: crypto.randomUUID(),
          pipelineId: publishedPipeline.id,
          expectedRevision: publishedPipeline.revision,
          inputs: ExecutionPortValuesSchema.parse(publishedPayload.inputs ?? {}),
          executionOverrides: ExecutionOverridesSchema.parse(
            publishedPayload.executionOverrides ?? {},
          ),
          deliveryRequirements: [],
        });

        const submission = await createExecutionMutate({
          dataProviderName: "execution",
          resource: "run-requests",
          values: request,
          successNotification: false,
          errorNotification: false,
        });
        const initialReceipt = RunRequestReceiptSchema.parse(submission.data);

        if (initialReceipt.state === "awaiting_approval") {
          const approved = await createExecutionMutate({
            dataProviderName: "execution",
            resource: "approval-actions",
            values: { approvalId: initialReceipt.approvalId, action: "approve" },
            successNotification: false,
            errorNotification: false,
          });

          return RunRequestReceiptSchema.parse(approved.data);
        }

        return initialReceipt;
      })(),
      (error) => (error instanceof Error ? error.message : "启动流水线失败"),
    );

    setPlayingPipelineId(null);

    result.match(
      (receipt) => {
        toastStore.getState().addToast({
          type: "success",
          title: t("pipelines.runStarted", {
            name: pipeline.name,
            defaultValue: `已启动「${pipeline.name}」`,
          }),
        });
        if (receipt.state === "accepted") {
          void navigate({ to: "/pipelines/jobs/$jobId", params: { jobId: receipt.jobId } });
        } else {
          void navigate({ to: "/pipelines/jobs" });
        }
      },
      (message) => {
        toastStore.getState().addToast({
          type: "error",
          title: t("pipelines.runFailed", {
            name: pipeline.name,
            defaultValue: `无法运行「${pipeline.name}」`,
          }),
          description: message,
        });
      },
    );
  };
  const handleScheduleOpen = (pipelineId: string) => () => setSchedulePipelineId(pipelineId);
  const handleScheduleClose = () => setSchedulePipelineId(null);
  const scheduledPipeline = pipelines.find((pipeline) => pipeline.id === schedulePipelineId);
  const scheduledRoutines = routinesResult.data.filter(
    (routine) => routine.pipelineId === schedulePipelineId,
  );

  if (pipelinesQuery?.isLoading) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          icon={<GitBranch className="h-4 w-4 text-primary" />}
          title={t("pipelines.title")}
        />
        <PageLoadingState variant="grid" />
      </div>
    );
  }

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={
          <Button className="flex items-center gap-1.5" size="sm" onClick={handleCreateClick}>
            <Plus className="h-3.5 w-3.5" />
            {t("pipelines.createNew")}
          </Button>
        }
        icon={<GitBranch className="h-4 w-4 text-primary" />}
        title={t("pipelines.title")}
      />

      {/* Toolbar */}
      <div className="flex shrink-0 flex-col gap-2 px-4 py-4 sm:px-7">
        <div className="flex flex-wrap items-center gap-2">
          <div
            aria-label={t("pipelines.filters.label")}
            className="flex min-w-0 flex-wrap items-center gap-1"
            role="group"
          >
            {filterKeys.map((filter) => (
              <Chip
                key={filter}
                active={activeFilter === filter}
                className="whitespace-nowrap px-2 sm:px-3"
                count={filterCounts[filter]}
                onClick={() => handleFilterChange(filter)}
              >
                {t(`pipelines.filters.${filter}`)}
              </Chip>
            ))}
          </div>
          <SearchInput
            className="ml-auto w-full sm:w-60"
            clearLabel={t("common.clearSearch")}
            label={t("common.search")}
            placeholder={t("pipelines.searchPlaceholder")}
            value={search}
            onChange={handleSearchInputChange}
            onClear={handleClearSearchButtonClick}
          />
        </div>
        {allTags.length > 0 && (
          <div className="flex flex-wrap items-center gap-1">
            {selectedTags.length > 0 && (
              <Button
                className="mr-1 h-6 px-2 text-[11px]"
                size="sm"
                variant="ghost"
                onClick={handleClearTagsButtonClick}
              >
                {t("common.clear")}
              </Button>
            )}
            {allTags.map((tag) => (
              <Chip
                key={tag}
                active={selectedTags.includes(tag)}
                onClick={() => handleTagBadgeClick(tag)}
              >
                #{tag}
              </Chip>
            ))}
          </div>
        )}
      </div>

      {/* Grid */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-6 pt-px sm:px-7">
        {filtered.length === 0 ? (
          <div className="canvas-grid flex min-h-[340px] flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong/75 px-6 py-12 text-center">
            <div className="flex size-13 items-center justify-center rounded-2xl border border-border bg-surface text-foreground/75">
              <Layers className="h-5 w-5" />
            </div>
            <p className="mt-4 text-[15px] font-semibold tracking-[-0.015em] text-foreground">
              {pipelines.length === 0 ? t("pipelines.noPipelines") : t("common.noResults")}
            </p>
            <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-pretty text-muted-foreground">
              {t("pipelines.emptyDescription")}
            </p>
            {pipelines.length === 0 ? (
              <Button
                className="mt-5 h-9 gap-1.5 rounded-xl px-4 shadow-soft"
                size="sm"
                onClick={handleCreateClick}
              >
                <Plus className="h-3.5 w-3.5" />
                {t("pipelines.createNew")}
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3">
            {filtered.map((p) => {
              const handlePipelineSchedule =
                routinesQuery?.isLoading || routinesQuery?.isError
                  ? undefined
                  : handleScheduleOpen(p.id);
              const handlePipelinePlay = () => void handlePlayPipeline(p);

              return (
                <PipelineCard
                  key={p.id}
                  isPlaying={playingPipelineId === p.id}
                  metrics={metricsByPipeline.get(p.id)!}
                  pipeline={p}
                  onPlay={handlePipelinePlay}
                  onSchedule={handlePipelineSchedule}
                />
              );
            })}
          </div>
        )}
      </div>
      {scheduledPipeline ? (
        <ScheduleEditor
          pipelineId={scheduledPipeline.id}
          pipelineName={scheduledPipeline.name}
          routines={scheduledRoutines}
          onClose={handleScheduleClose}
        />
      ) : null}
    </div>
  );
};
