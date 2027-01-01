import { useWorkspaceFilters, useWorkspaceId } from "../../../hooks/useWorkspace";
import { useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { LayoutGrid, Plus, RefreshCw, Table2, Workflow } from "lucide-react";
import { useTranslation } from "react-i18next";
import { ResultAsync } from "neverthrow";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";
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
import { registerOptimisticExecutionJob } from "../../../execution/executionActivity";
import { PageLoadingState } from "../../../components/PageLoadingState";
import { PageHeader } from "../../../components/PageHeader";
import { ScheduleEditor } from "../../../components/ScheduleEditor";
import { Chip, SearchInput } from "../../../components/primitives";
import { useSelectableLocalRuntimes } from "../../CanvasPage/utils/useSelectableLocalRuntimes";
import { toastStore } from "../../../store/toastStore";
import { usePipelinesPageStore } from "../_store";
import { PipelineCard } from "../PipelineCard";
import { PipelinesTable } from "../PipelinesTable";
import { buildPipelineMetrics, filterPipelines } from "../pipelineMetrics";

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
  const activeFilter = useStore(store, (s) => s.activeFilter);
  const viewMode = useStore(store, (s) => s.viewMode);
  const currentWorkspaceId = useWorkspaceId();
  const handleSearchInputChange = useStore(store, (s) => s.handleSearchInputChange);
  const handleClearSearchButtonClick = useStore(store, (s) => s.handleClearSearchButtonClick);
  const handleFilterChange = useStore(store, (s) => s.handleFilterChange);
  const handleViewModeChange = useStore(store, (s) => s.handleViewModeChange);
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
      selectedTags: [],
      currentWorkspaceId,
      activeFilter,
    });
  }, [activeFilter, currentWorkspaceId, metricsByPipeline, pipelinesData, search]);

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

        const approvedResponse =
          initialReceipt.state === "awaiting_approval"
            ? await createExecutionMutate({
                dataProviderName: "execution",
                resource: "approval-actions",
                values: { approvalId: initialReceipt.approvalId, action: "approve" },
                successNotification: false,
                errorNotification: false,
              })
            : null;
        const finalReceipt = approvedResponse
          ? RunRequestReceiptSchema.parse(approvedResponse.data)
          : initialReceipt;

        if (finalReceipt.state === "accepted") {
          registerOptimisticExecutionJob({
            jobId: finalReceipt.jobId,
            pipelineId: publishedPipeline.id,
            pipelineName: pipeline.name,
            pipelineRevision: publishedPipeline.revision,
            requestId: request.requestId,
            workspaceId: currentWorkspaceId,
          });
        }

        return finalReceipt;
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
  const handleTableSchedule =
    routinesQuery?.isLoading || routinesQuery?.isError
      ? undefined
      : (pipelineId: string) => setSchedulePipelineId(pipelineId);
  const handlePlayPipelineSync = (pipeline: PipelineData) => void handlePlayPipeline(pipeline);
  const handleScheduleClose = () => setSchedulePipelineId(null);
  const handleRetryPipelines = () => {
    void pipelinesQuery?.refetch?.();
  };
  const scheduledPipeline = pipelines.find((pipeline) => pipeline.id === schedulePipelineId);
  const scheduledRoutines = routinesResult.data.filter(
    (routine) => routine.pipelineId === schedulePipelineId,
  );
  const isInitialLoading =
    Boolean(pipelinesQuery?.isLoading) ||
    (Boolean(pipelinesQuery?.isPending) && pipelinesData === undefined);
  const isLoadError = Boolean(pipelinesQuery?.isError) && pipelinesData === undefined;

  if (isInitialLoading) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          actions={
            <Button className="flex items-center gap-1.5" size="sm" onClick={handleCreateClick}>
              <Plus className="h-3.5 w-3.5" />
              {t("pipelines.createNew")}
            </Button>
          }
          icon={<Workflow className="h-4 w-4 text-primary" />}
          title={t("pipelines.title")}
        />
        <PageLoadingState immediate variant={viewMode === "table" ? "table" : "pipelines"} />
      </div>
    );
  }

  if (isLoadError) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          actions={
            <Button className="flex items-center gap-1.5" size="sm" onClick={handleCreateClick}>
              <Plus className="h-3.5 w-3.5" />
              {t("pipelines.createNew")}
            </Button>
          }
          icon={<Workflow className="h-4 w-4 text-primary" />}
          title={t("pipelines.title")}
        />
        <div className="flex min-h-0 flex-1 flex-col items-center justify-center px-6 py-12 text-center">
          <div className="flex size-12 items-center justify-center rounded-2xl border border-border bg-surface text-muted-foreground">
            <Workflow className="size-5" />
          </div>
          <p className="mt-4 text-sm font-semibold text-foreground">
            {t("pipelines.loadFailed", { defaultValue: "流水线列表加载失败" })}
          </p>
          <p className="mt-1 max-w-xs text-xs text-muted-foreground">
            {t("pipelines.loadFailedDescription", {
              defaultValue: "与当前节点的连接暂时中断，请点击重试重新拉取。",
            })}
          </p>
          <Button
            className="mt-4 gap-1.5"
            data-testid="pipelines-retry-button"
            size="sm"
            type="button"
            variant="outline"
            onClick={handleRetryPipelines}
          >
            <RefreshCw className="size-3.5" />
            {t("common.retry", { defaultValue: "重新加载" })}
          </Button>
        </div>
      </div>
    );
  }

  const filterSelectItems = filterKeys.map((filter) => ({
    value: filter,
    label: `${t(`pipelines.filters.${filter}`)} · ${filterCounts[filter]}`,
  }));

  const handleFilterSelectChange = (value: string | null) => {
    if (!value) return;
    handleFilterChange(value as (typeof filterKeys)[number]);
  };

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={
          <Button className="flex items-center gap-1.5" size="sm" onClick={handleCreateClick}>
            <Plus className="h-3.5 w-3.5" />
            {t("pipelines.createNew")}
          </Button>
        }
        icon={<Workflow className="h-4 w-4 text-primary" />}
        title={t("pipelines.title")}
      />

      {/* Toolbar */}
      <div
        className="@container/pipelines-toolbar flex shrink-0 flex-nowrap items-center gap-2.5 px-3 py-3.5"
        data-testid="pipelines-toolbar"
      >
        <div
          className="min-w-0 shrink-0 @[720px]/pipelines-toolbar:hidden"
          data-testid="pipelines-filter-select"
        >
          <Select
            items={filterSelectItems}
            value={activeFilter}
            onValueChange={handleFilterSelectChange}
          >
            <SelectTrigger
              aria-label={t("pipelines.filters.label")}
              className="h-8 max-w-[144px] gap-1.5 rounded-lg border-border bg-surface-2/60 px-2.5 text-xs font-medium text-foreground tabular-nums [&_svg]:size-3.5"
              data-testid="pipelines-filter-select-trigger"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start">
              {filterSelectItems.map((item) => (
                <SelectItem
                  key={item.value}
                  className="tabular-nums"
                  data-testid={`pipelines-filter-option-${item.value}`}
                  value={item.value}
                >
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div
          aria-label={t("pipelines.filters.label")}
          className="hidden min-w-0 flex-nowrap items-center gap-1 @[720px]/pipelines-toolbar:flex"
          role="group"
        >
          {filterKeys.map((filter) => (
            <Chip
              key={filter}
              active={activeFilter === filter}
              className="shrink-0 whitespace-nowrap px-2.5"
              count={filterCounts[filter]}
              onClick={() => handleFilterChange(filter)}
            >
              {t(`pipelines.filters.${filter}`)}
            </Chip>
          ))}
        </div>

        <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 @[720px]/pipelines-toolbar:flex-none">
          <SearchInput
            className="min-w-0 flex-1 max-w-56 @[720px]/pipelines-toolbar:w-56 @[720px]/pipelines-toolbar:flex-none"
            clearLabel={t("common.clearSearch")}
            label={t("common.search")}
            placeholder={t("pipelines.searchPlaceholder")}
            value={search}
            onChange={handleSearchInputChange}
            onClear={handleClearSearchButtonClick}
          />
          <div
            aria-label="视图切换"
            className="inline-flex h-8 shrink-0 items-center rounded-lg border border-border bg-surface-2/60 p-0.5"
            data-testid="pipelines-view-toggle"
            role="group"
          >
            <Button
              unstyled
              aria-label="表格"
              aria-pressed={viewMode === "table"}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md px-2 @[480px]/pipelines-toolbar:px-2.5 text-xs font-medium whitespace-nowrap transition-colors",
                viewMode === "table"
                  ? "bg-background text-foreground ring-1 ring-border/70"
                  : "text-muted-foreground hover:text-foreground",
              )}
              data-testid="pipelines-view-table"
              title="表格"
              type="button"
              onClick={() => handleViewModeChange("table")}
            >
              <Table2 className="size-3.5 shrink-0" />
              <span className="hidden @[480px]/pipelines-toolbar:inline">表格</span>
            </Button>
            <Button
              unstyled
              aria-label="卡片"
              aria-pressed={viewMode === "card"}
              className={cn(
                "inline-flex h-7 items-center gap-1.5 rounded-md px-2 @[480px]/pipelines-toolbar:px-2.5 text-xs font-medium whitespace-nowrap transition-colors",
                viewMode === "card"
                  ? "bg-background text-foreground ring-1 ring-border/70"
                  : "text-muted-foreground hover:text-foreground",
              )}
              data-testid="pipelines-view-card"
              title="卡片"
              type="button"
              onClick={() => handleViewModeChange("card")}
            >
              <LayoutGrid className="size-3.5 shrink-0" />
              <span className="hidden @[480px]/pipelines-toolbar:inline">卡片</span>
            </Button>
          </div>
        </div>
      </div>

      {/* Content */}
      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-6 pt-px">
        {filtered.length === 0 ? (
          <div className="canvas-grid flex min-h-[340px] flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong/75 px-6 py-12 text-center">
            <div className="flex size-13 items-center justify-center rounded-2xl border border-border bg-surface text-foreground/75">
              <Workflow className="h-5 w-5" />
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
        ) : viewMode === "table" ? (
          <PipelinesTable
            metricsByPipeline={metricsByPipeline}
            pipelines={filtered}
            playingPipelineId={playingPipelineId}
            onPlay={handlePlayPipelineSync}
            onSchedule={handleTableSchedule}
          />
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
