import { useWorkspaceId, useWorkspaceFilters } from "../../../hooks/useWorkspace";
import { useState } from "react";
import { useStore } from "zustand";
import { useNavigate } from "@tanstack/react-router";
import { CalendarDays, Clock, ListChecks, Play, Rows3 } from "lucide-react";
import { useTranslation } from "react-i18next";
import type { ExecutionJobSummary, PipelineData, Routine } from "@repo/schemas";
import { useList } from "@refinedev/core";
import { ResourceName } from "../../../constants";
import { PageLoadingState } from "../../../components/PageLoadingState";
import { PageHeader } from "../../../components/PageHeader";
import { ScheduleEditor } from "../../../components/ScheduleEditor";
import { PipelinePickerDialog } from "../../../components/PipelinePickerDialog";
import { Chip, Icon, SearchInput } from "../../../components/primitives";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { JOB_STATUS_FILTERS, useJobsPageStore, type JobStatusFilter } from "../_store";
import { JobsCalendar } from "../JobsCalendar";
import { JobsTable } from "../JobsTable";
import { jobStateFilter } from "../jobState";

type JobsView = "calendar" | "list";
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
  const store = useJobsPageStore();
  const search = useStore(store, (s) => s.search);
  const statusFilter = useStore(store, (s) => s.statusFilter);
  const handleSearchInputChange = useStore(store, (s) => s.handleSearchInputChange);
  const handleSearchClearButtonClick = useStore(store, (s) => s.handleSearchClearButtonClick);
  const handleStatusFilterButtonClick = useStore(store, (s) => s.handleStatusFilterButtonClick);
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

  if (jobsQuery?.isLoading && !jobsQuery?.isError && jobs.length === 0) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          actions={
            <>
              <Button
                className="flex items-center gap-1.5"
                size="sm"
                variant="outline"
                onClick={handleNewRoutineClick}
              >
                <Clock className="h-3.5 w-3.5" />
                {t("jobs.newRoutine")}
              </Button>
              <Button className="flex items-center gap-1.5" size="sm" onClick={handleNewRunClick}>
                <Play className="h-3.5 w-3.5" />
                {t("jobs.newRun")}
              </Button>
            </>
          }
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
          <>
            <Button
              className="flex items-center gap-1.5"
              size="sm"
              variant="outline"
              onClick={handleNewRoutineClick}
            >
              <Clock className="h-3.5 w-3.5" />
              {t("jobs.newRoutine")}
            </Button>
            <Button className="flex items-center gap-1.5" size="sm" onClick={handleNewRunClick}>
              <Play className="h-3.5 w-3.5" />
              {t("jobs.newRun")}
            </Button>
          </>
        }
        icon={<Icon className="text-muted-foreground" icon={ListChecks} size={18} />}
        title={t("jobs.title")}
      />

      <div
        className="flex shrink-0 flex-wrap items-center gap-3 px-4 py-4 sm:px-7"
        data-testid="jobs-toolbar"
      >
        <div className="flex gap-1 rounded-xl bg-surface-2 p-1" data-testid="jobs-view-toggle">
          {(
            [
              ["list", Rows3],
              ["calendar", CalendarDays],
            ] as const
          ).map(([candidate, IconComponent]) => (
            <Button
              key={candidate}
              unstyled
              className={cn(
                "flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors",
                view === candidate
                  ? "bg-surface text-foreground shadow-soft ring-1 ring-border"
                  : "text-muted-foreground hover:text-foreground",
              )}
              data-testid={`jobs-view-${candidate}`}
              type="button"
              onClick={handleViewClick(candidate)}
            >
              <IconComponent className="size-3.5" />
              {t(`jobs.views.${candidate}`)}
            </Button>
          ))}
        </div>
        {view === "list" ? (
          <div className="flex w-full min-w-0 flex-col gap-2 lg:flex-1 lg:flex-row lg:items-center lg:justify-end">
            <div className="flex min-w-0 flex-wrap items-center gap-1">
              {JOB_STATUS_FILTERS.map((filter) => (
                <Chip
                  key={filter}
                  active={statusFilter === filter}
                  className="shrink-0"
                  count={filterCounts[filter]}
                  onClick={() => handleStatusFilterButtonClick(filter)}
                >
                  {filter === "Cancelled"
                    ? t("jobs.filters.cancelled", t("executionUi.cancelled"))
                    : t(FILTER_LABEL_KEYS[filter])}
                </Chip>
              ))}
            </div>
            <SearchInput
              className="w-full shrink-0 lg:w-52"
              clearLabel={t("common.clearSearch")}
              label={t("jobs.searchPlaceholder")}
              placeholder={t("jobs.searchPlaceholder")}
              value={search}
              onChange={handleSearchInputChange}
              onClear={handleSearchClearButtonClick}
            />
          </div>
        ) : null}
      </div>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto px-4 pb-6 pt-px sm:px-7">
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
