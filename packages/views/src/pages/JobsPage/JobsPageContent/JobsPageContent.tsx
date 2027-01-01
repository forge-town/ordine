import { useMemo, useState } from "react";
import { useStore } from "zustand";
import { useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, Clock, ListChecks, Orbit, Play, Rows3, Workflow } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ExecutionJobSummary, PipelineData, Routine } from "@repo/schemas";
import { useList } from "@refinedev/core";
import { ResourceName } from "../../../constants";
import { PageLoadingState } from "../../../components/PageLoadingState";
import { PageHeader } from "../../../components/PageHeader";
import { ScheduleEditor } from "../../../components/ScheduleEditor";
import { PipelinePickerDialog } from "../../../components/PipelinePickerDialog";
import { Chip, Icon, SearchInput } from "../../../components/primitives";
import { useWorkspaceId, useWorkspaceFilters } from "../../../hooks/useWorkspace";
import { useOptionalPlatform } from "../../../platform";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";
import { createOrdersClient } from "../../OrdersPage/ordersClient";
import { OrdersHistoryPanel } from "../../OrdersPage/OrdersHistoryPanel";
import { isOrderActiveStatus } from "../../OrdersPage/orderStatusMeta";
import { JOB_STATUS_FILTERS, useJobsPageStore, type JobStatusFilter } from "../_store";
import { JobsCalendar } from "../JobsCalendar";
import { JobsTable } from "../JobsTable";
import { jobStateFilter } from "../jobState";

type JobsSourceTab = "pipelines" | "orders";
type JobsView = "calendar" | "list";

const readInitialSourceTab = (): JobsSourceTab => {
  const search = globalThis.location?.search;
  if (!search) return "pipelines";

  return new URLSearchParams(search).get("tab") === "orders" ? "orders" : "pipelines";
};
type SchedulingState =
  | "pick"
  | {
      pipelineId: string;
      pipelineName: string;
      routine: Routine | null;
    }
  | null;

const FILTER_LABEL_KEYS: Record<JobStatusFilter, string> = {
  All: "jobs.filters.all",
  Completed: "jobs.filters.completed",
  Failed: "jobs.filters.failed",
  Running: "jobs.filters.running",
  Waiting: "jobs.filters.waiting",
  Cancelled: "jobs.filters.cancelled",
};

export const JobsPageContent = () => {
  const { t } = useTranslation();
  const { result: jobsResult, query: jobsQuery } = useList<ExecutionJobSummary>({
    dataProviderName: "execution",
    resource: "job-summaries",
    pagination: { mode: "off" },
    queryOptions: {
      retry: false,
      refetchOnWindowFocus: false,
      refetchInterval: (query) => {
        if (query.state.status === "error") return false;
        const rows = query.state.data?.data ?? [];
        const hasActiveJob = rows.some((job) => {
          const category = jobStateFilter[job.state];

          return category === "Running" || category === "Waiting";
        });

        return hasActiveJob ? 1500 : 5000;
      },
    },
  });
  const { result: routinesResult, query: routinesQuery } = useList<Routine>({
    resource: ResourceName.routines,
  });
  const { result: pipelinesResult } = useList<PipelineData>({
    filters: useWorkspaceFilters(),
    resource: ResourceName.pipelines,
  });
  const workspaceId = useWorkspaceId();
  const jobs = jobsResult.data.filter(
    (job) => job.workspaceId === workspaceId || (!job.workspaceId && workspaceId === "default"),
  );
  const pipelines = pipelinesResult.data;
  const pipelineIds = new Set(pipelines.map((pipeline) => pipeline.id));
  const routines = routinesResult.data.filter((routine) => pipelineIds.has(routine.pipelineId));
  const navigate = useNavigate();
  const platform = useOptionalPlatform();
  const hasOrdersTransport = Boolean(
    platform?.apiBaseUrl && typeof platform.request === "function",
  );
  const ordersClient = useMemo(
    () => (hasOrdersTransport && platform ? createOrdersClient(platform) : null),
    [hasOrdersTransport, platform],
  );
  const ordersCountQuery = useQuery({
    queryKey: ["orders", platform?.apiBaseUrl ?? "", workspaceId] as const,
    queryFn: () => ordersClient!.listOrders(workspaceId),
    enabled: Boolean(ordersClient),
    retry: false,
    refetchOnWindowFocus: false,
    refetchInterval: (query) => {
      if (query.state.status === "error") return false;
      const items = query.state.data ?? [];

      return items.some((item) => isOrderActiveStatus(item.status)) ? 2000 : 10_000;
    },
  });
  const orderCount = ordersCountQuery.data?.length ?? 0;

  const store = useJobsPageStore();
  const search = useStore(store, (s) => s.search);
  const statusFilter = useStore(store, (s) => s.statusFilter);
  const handleSearchInputChange = useStore(store, (s) => s.handleSearchInputChange);
  const handleSearchClearButtonClick = useStore(store, (s) => s.handleSearchClearButtonClick);
  const handleStatusFilterButtonClick = useStore(store, (s) => s.handleStatusFilterButtonClick);
  const [sourceTab, setSourceTab] = useState<JobsSourceTab>(readInitialSourceTab);
  const [view, setView] = useState<JobsView>("list");
  const [scheduling, setScheduling] = useState<SchedulingState>(null);

  const filterCounts: Record<JobStatusFilter, number> = {
    All: jobs.length,
    Completed: jobs.filter((job) => jobStateFilter[job.state] === "Completed").length,
    Failed: jobs.filter((job) => jobStateFilter[job.state] === "Failed").length,
    Running: jobs.filter((job) => jobStateFilter[job.state] === "Running").length,
    Waiting: jobs.filter((job) => jobStateFilter[job.state] === "Waiting").length,
    Cancelled: jobs.filter((job) => jobStateFilter[job.state] === "Cancelled").length,
  };

  const filterLabel = (filter: JobStatusFilter) =>
    filter === "Cancelled"
      ? t("jobs.filters.cancelled", t("executionUi.cancelled"))
      : t(FILTER_LABEL_KEYS[filter]);

  const statusSelectItems = JOB_STATUS_FILTERS.map((filter) => ({
    value: filter,
    label: `${filterLabel(filter)} · ${filterCounts[filter]}`,
  }));

  const handleStatusSelectChange = (value: string | null) => {
    if (!value) return;
    handleStatusFilterButtonClick(value as JobStatusFilter);
  };

  const filtered = jobs.filter((job) => {
    const q = search.toLowerCase();
    const matchStatus = statusFilter === "All" || jobStateFilter[job.state] === statusFilter;
    const matchSearch =
      !q ||
      job.id.toLowerCase().includes(q) ||
      job.pipelineName.toLowerCase().includes(q) ||
      job.requestId.toLowerCase().includes(q) ||
      (job.triggeredBy?.label.toLowerCase().includes(q) ?? false) ||
      (job.subjectId?.toLowerCase().includes(q) ?? false);

    return matchStatus && matchSearch;
  });

  const handleOpenJob = (job: ExecutionJobSummary) => {
    void navigate({ to: "/pipelines/jobs/$jobId", params: { jobId: job.id } });
  };
  const handleJobsChanged = () => {
    void jobsQuery?.refetch?.();
  };
  const handleNewRoutineClick = () => setScheduling("pick");
  const handleNewRunClick = () => void navigate({ to: "/pipelines" });
  const handleNewOrderClick = () => void navigate({ to: "/orders" });
  const handleSourceTabClick = (next: JobsSourceTab) => () => setSourceTab(next);
  const handleViewClick = (candidate: JobsView) => () => setView(candidate);
  const handleEditRoutine = (routine: Routine) => {
    const pipeline = pipelines.find((item) => item.id === routine.pipelineId);
    setScheduling({
      pipelineId: routine.pipelineId,
      pipelineName: pipeline?.name ?? routine.name,
      routine,
    });
  };
  const handlePickerClose = () => setScheduling(null);
  const handlePipelinePick = (pipeline: PipelineData) => {
    setScheduling({
      pipelineId: pipeline.id,
      pipelineName: pipeline.name,
      routine: null,
    });
  };
  const handleScheduleEditorClose = () => {
    setScheduling(null);
    void routinesQuery?.refetch?.();
  };

  const sourceTabSwitcher = (
    <div
      aria-label="运行记录类型"
      className="inline-flex h-7 shrink-0 items-center rounded-lg border border-border bg-surface-2/60 p-0.5"
      data-testid="jobs-source-tabs"
      role="tablist"
    >
      <Button
        unstyled
        aria-selected={sourceTab === "pipelines"}
        className={cn(
          "inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors",
          sourceTab === "pipelines"
            ? "bg-background text-foreground shadow-2xs ring-1 ring-border/70"
            : "text-muted-foreground hover:text-foreground",
        )}
        data-testid="jobs-source-tab-pipelines"
        role="tab"
        type="button"
        onClick={handleSourceTabClick("pipelines")}
      >
        <Workflow className="size-3 shrink-0" />
        <span>流水线</span>
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
          {jobs.length}
        </span>
      </Button>
      <Button
        unstyled
        aria-selected={sourceTab === "orders"}
        className={cn(
          "inline-flex h-6 cursor-pointer items-center gap-1.5 rounded-md px-2 text-xs font-medium whitespace-nowrap transition-colors",
          sourceTab === "orders"
            ? "bg-background text-foreground shadow-2xs ring-1 ring-border/70"
            : "text-muted-foreground hover:text-foreground",
        )}
        data-testid="jobs-source-tab-orders"
        role="tab"
        type="button"
        onClick={handleSourceTabClick("orders")}
      >
        <Orbit className="size-3 shrink-0" />
        <span>指令</span>
        <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
          {orderCount}
        </span>
      </Button>
    </div>
  );

  if (
    sourceTab === "pipelines" &&
    jobsQuery?.isLoading &&
    !jobsQuery?.isError &&
    jobs.length === 0
  ) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          actions={
            <>
              <Button
                aria-label={t("jobs.newRoutine")}
                className="flex items-center gap-1.5"
                size="sm"
                title={t("jobs.newRoutine")}
                variant="outline"
                onClick={handleNewRoutineClick}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden @[460px]/page-top-bar:inline">{t("jobs.newRoutine")}</span>
              </Button>
              <Button className="flex items-center gap-1.5" size="sm" onClick={handleNewRunClick}>
                <Play className="h-3.5 w-3.5 shrink-0" />
                {t("jobs.newRun")}
              </Button>
            </>
          }
          badge={sourceTabSwitcher}
          icon={<Icon className="text-muted-foreground" icon={ListChecks} size={18} />}
          title={t("jobs.title")}
        />
        <PageLoadingState variant="jobs" />
      </div>
    );
  }

  return (
    <div className="relative flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={
          sourceTab === "orders" ? (
            <Button className="flex items-center gap-1.5" size="sm" onClick={handleNewOrderClick}>
              <Orbit className="h-3.5 w-3.5 shrink-0" />
              <span>下达指令</span>
            </Button>
          ) : (
            <>
              <Button
                aria-label={t("jobs.newRoutine")}
                className="flex items-center gap-1.5"
                size="sm"
                title={t("jobs.newRoutine")}
                variant="outline"
                onClick={handleNewRoutineClick}
              >
                <Clock className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden @[460px]/page-top-bar:inline">{t("jobs.newRoutine")}</span>
              </Button>
              <Button className="flex items-center gap-1.5" size="sm" onClick={handleNewRunClick}>
                <Play className="h-3.5 w-3.5 shrink-0" />
                {t("jobs.newRun")}
              </Button>
            </>
          )
        }
        badge={sourceTabSwitcher}
        icon={<Icon className="text-muted-foreground" icon={ListChecks} size={18} />}
        title={t("jobs.title")}
      />

      {sourceTab === "orders" ? (
        <OrdersHistoryPanel />
      ) : (
        <>
          <div
            className="@container/jobs-toolbar flex shrink-0 flex-nowrap items-center gap-3 px-3 py-3.5"
            data-testid="jobs-toolbar"
          >
            {view === "list" ? (
              <>
                <div
                  className="min-w-0 shrink-0 @[900px]/jobs-toolbar:hidden"
                  data-testid="jobs-status-select"
                >
                  <Select
                    items={statusSelectItems}
                    value={statusFilter}
                    onValueChange={handleStatusSelectChange}
                  >
                    <SelectTrigger
                      aria-label={t("jobs.filters.all")}
                      className="h-8 max-w-[136px] gap-1.5 rounded-lg border-border bg-surface-2/60 px-2.5 text-xs font-medium text-foreground tabular-nums [&_svg]:size-3.5"
                      data-testid="jobs-status-select-trigger"
                    >
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent align="start">
                      {statusSelectItems.map((item) => (
                        <SelectItem
                          key={item.value}
                          className="tabular-nums"
                          data-testid={`jobs-status-option-${item.value}`}
                          value={item.value}
                        >
                          {item.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
                <div
                  aria-label={t("jobs.filters.all")}
                  className="hidden min-w-0 flex-nowrap items-center gap-1 @[900px]/jobs-toolbar:flex"
                  role="group"
                >
                  {JOB_STATUS_FILTERS.map((filter) => (
                    <Chip
                      key={filter}
                      active={statusFilter === filter}
                      className="shrink-0 whitespace-nowrap px-2.5"
                      count={filterCounts[filter]}
                      onClick={() => handleStatusFilterButtonClick(filter)}
                    >
                      {filterLabel(filter)}
                    </Chip>
                  ))}
                </div>
              </>
            ) : null}

            <div className="ml-auto flex min-w-0 flex-1 items-center justify-end gap-2 @[900px]/jobs-toolbar:flex-none">
              {view === "list" ? (
                <SearchInput
                  className="min-w-0 flex-1 max-w-52 @[900px]/jobs-toolbar:w-52 @[900px]/jobs-toolbar:flex-none"
                  clearLabel={t("common.clearSearch")}
                  label={t("jobs.searchPlaceholder")}
                  placeholder={t("jobs.searchPlaceholder")}
                  value={search}
                  onChange={handleSearchInputChange}
                  onClear={handleSearchClearButtonClick}
                />
              ) : null}
              <div
                aria-label={t("jobs.views.list")}
                className="inline-flex h-8 shrink-0 items-center rounded-lg border border-border bg-surface-2/60 p-0.5"
                data-testid="jobs-view-toggle"
                role="group"
              >
                {(
                  [
                    ["list", Rows3],
                    ["calendar", CalendarDays],
                  ] as const
                ).map(([candidate, IconComponent]) => (
                  <Button
                    key={candidate}
                    unstyled
                    aria-label={t(`jobs.views.${candidate}`)}
                    aria-pressed={view === candidate}
                    className={cn(
                      "inline-flex h-7 items-center gap-1.5 rounded-md px-2 @[480px]/jobs-toolbar:px-2.5 text-xs font-medium whitespace-nowrap transition-colors",
                      view === candidate
                        ? "bg-background text-foreground ring-1 ring-border/70"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    data-testid={`jobs-view-${candidate}`}
                    title={t(`jobs.views.${candidate}`)}
                    type="button"
                    onClick={handleViewClick(candidate)}
                  >
                    <IconComponent className="size-3.5 shrink-0" />
                    <span className="hidden @[480px]/jobs-toolbar:inline">
                      {t(`jobs.views.${candidate}`)}
                    </span>
                  </Button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-3 pb-6 pt-px">
            {jobsQuery.isError ? (
              <div
                className="flex min-h-[280px] flex-1 flex-col items-center justify-center gap-3 rounded-2xl border border-destructive/20 bg-destructive/[0.04] px-6 py-12 text-center text-sm"
                role="alert"
              >
                <p className="max-w-md text-destructive">
                  {jobsQuery.error?.message ?? t("executionUi.couldNotLoadJobs")}
                </p>
                <Button size="sm" variant="outline" onClick={handleJobsChanged}>
                  {t("executionUi.reload")}
                </Button>
              </div>
            ) : view === "list" ? (
              filtered.length === 0 ? (
                <div className="canvas-grid flex min-h-[340px] flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong/75 px-6 py-12 text-center">
                  <div className="flex size-13 items-center justify-center rounded-2xl border border-border bg-surface text-foreground/75">
                    <ListChecks className="h-5 w-5" />
                  </div>
                  <p className="mt-4 text-[15px] font-semibold tracking-[-0.015em] text-foreground">
                    {jobs.length === 0 ? t("jobs.emptyTitle") : t("jobs.noMatchTitle")}
                  </p>
                  <p className="mt-1.5 max-w-xs text-[13px] leading-relaxed text-pretty text-muted-foreground">
                    {t("jobs.emptyBody")}
                  </p>
                  {jobs.length === 0 ? (
                    <Button
                      className="mt-5 h-9 gap-1.5 rounded-xl px-4 shadow-soft"
                      size="sm"
                      onClick={handleNewRunClick}
                    >
                      <Play className="h-3.5 w-3.5" />
                      {t("jobs.newRun")}
                    </Button>
                  ) : null}
                </div>
              ) : (
                <JobsTable jobs={filtered} onChanged={handleJobsChanged} onOpen={handleOpenJob} />
              )
            ) : (
              <JobsCalendar
                jobs={jobs}
                routines={routines}
                onEditRoutine={handleEditRoutine}
                onNewRoutine={handleNewRoutineClick}
                onOpenJob={handleOpenJob}
              />
            )}
          </div>
        </>
      )}

      {scheduling === "pick" ? (
        <PipelinePickerDialog
          pipelines={pipelines}
          routines={routines}
          onClose={handlePickerClose}
          onPick={handlePipelinePick}
        />
      ) : null}
      {scheduling && scheduling !== "pick" ? (
        <ScheduleEditor
          pipelineId={scheduling.pipelineId}
          pipelineName={scheduling.pipelineName}
          routine={scheduling.routine}
          routines={routines.filter((routine) => routine.pipelineId === scheduling.pipelineId)}
          onClose={handleScheduleEditorClose}
        />
      ) : null}
    </div>
  );
};
