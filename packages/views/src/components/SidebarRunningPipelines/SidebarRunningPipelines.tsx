import { useEffect, useMemo, useState } from "react";
import { Link } from "@tanstack/react-router";
import { useList } from "@refinedev/core";
import { Activity, CheckCircle2, Clock, Loader2, XCircle } from "lucide-react";
import type { ExecutionJobSummary } from "@repo/schemas";
import {
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarSeparator,
  useSidebar,
} from "@repo/ui/sidebar";
import { cn } from "@repo/ui/lib/utils";
import { useWorkspaceId } from "../../hooks/useWorkspace";

export interface SidebarRunningPipelinesProps {
  currentPath: string;
  onNavigate?: () => void;
}

const ACTIVE_JOB_STATES = new Set([
  "queued",
  "running",
  "waiting_for_input",
  "paused",
  "cancelling",
]);

const formatElapsed = (job: ExecutionJobSummary, nowMs: number): string => {
  const startRaw = job.startedAt ?? job.createdAt;
  if (!startRaw) return "";
  const start = new Date(startRaw).getTime();
  const end = job.finishedAt ? new Date(job.finishedAt).getTime() : nowMs;
  if (!Number.isFinite(start) || !Number.isFinite(end)) return "";
  const seconds = Math.max(0, end - start) / 1000;
  if (seconds < 60) return `${Math.round(seconds)}s`;
  const minutes = Math.floor(seconds / 60);
  const rem = Math.round(seconds % 60);

  return `${minutes}m${String(rem).padStart(2, "0")}s`;
};

const renderStatusIndicator = (state: ExecutionJobSummary["state"]) => {
  if (state === "running" || state === "queued" || state === "cancelling") {
    return (
      <Loader2 className="size-3.5 shrink-0 animate-spin text-cobalt motion-reduce:animate-none" />
    );
  }
  if (state === "waiting_for_input" || state === "paused") {
    return <Clock className="size-3.5 shrink-0 text-amber-500" />;
  }
  if (state === "succeeded") {
    return <CheckCircle2 className="size-3.5 shrink-0 text-emerald-500" />;
  }
  if (state === "failed" || state === "timed_out" || state === "interrupted") {
    return <XCircle className="size-3.5 shrink-0 text-destructive" />;
  }

  return <Activity className="size-3.5 shrink-0 text-muted-foreground" />;
};

export const SidebarRunningPipelines = ({
  currentPath,
  onNavigate: handleNavigate,
}: SidebarRunningPipelinesProps) => {
  const workspaceId = useWorkspaceId();
  const { state: sidebarState } = useSidebar();
  const [nowMs, setNowMs] = useState(() => Date.now());

  const { result: jobsResult } = useList<ExecutionJobSummary>({
    dataProviderName: "execution",
    resource: "job-summaries",
    pagination: { mode: "off" },
    queryOptions: {
      retry: false,
      refetchOnWindowFocus: false,
      refetchInterval: (query) => {
        if (query.state.status === "error") return false;
        const rows = query.state.data?.data ?? [];

        return rows.some((job) => ACTIVE_JOB_STATES.has(job.state)) ? 2000 : 8000;
      },
    },
  });

  const { activeJobs, visibleJobs } = useMemo(() => {
    const workspaceJobs = jobsResult.data.filter((job) => job.workspaceId === workspaceId);
    const sorted = [...workspaceJobs].sort((left, right) => {
      const leftTs = new Date(left.startedAt ?? left.createdAt).getTime();
      const rightTs = new Date(right.startedAt ?? right.createdAt).getTime();

      return rightTs - leftTs;
    });
    const active = sorted.filter((job) => ACTIVE_JOB_STATES.has(job.state));
    const recent = sorted.filter((job) => !ACTIVE_JOB_STATES.has(job.state));
    const combined = [...active.slice(0, 6), ...recent.slice(0, Math.max(0, 5 - active.length))];

    return { activeJobs: active, visibleJobs: combined };
  }, [jobsResult.data, workspaceId]);

  const hasActiveJobs = activeJobs.length > 0;

  useEffect(() => {
    if (!hasActiveJobs) return;
    const timer = setInterval(() => setNowMs(Date.now()), 1000);

    return () => clearInterval(timer);
  }, [hasActiveJobs]);

  if (visibleJobs.length === 0) return null;

  return (
    <>
      <SidebarSeparator className="my-1" />
      <SidebarGroup className="overflow-hidden px-2 py-1" data-testid="sidebar-running-pipelines">
        <SidebarGroupLabel className="flex items-center justify-between gap-2 px-2 text-[10.5px] font-semibold uppercase tracking-[0.06em] text-muted-foreground group-data-[collapsible=icon]/sidebar:pointer-events-none">
          <span className="flex items-center gap-1.5 truncate">
            {hasActiveJobs ? (
              <span className="inline-block size-1.5 rounded-full bg-cobalt animate-pulse motion-reduce:animate-none" />
            ) : null}
            <span>{hasActiveJobs ? "正在运行" : "近期运行"}</span>
          </span>
          {hasActiveJobs ? (
            <span className="rounded-full bg-cobalt/15 px-1.5 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-cobalt">
              {activeJobs.length}
            </span>
          ) : null}
        </SidebarGroupLabel>

        <SidebarGroupContent>
          <SidebarMenu className="gap-0.5">
            {visibleJobs.map((job) => {
              const targetPath = `/pipelines/jobs/${job.id}`;
              const isActive = currentPath === targetPath;
              const isJobRunning = ACTIVE_JOB_STATES.has(job.state);
              const elapsed = formatElapsed(job, nowMs);

              return (
                <SidebarMenuItem key={job.id}>
                  <SidebarMenuButton
                    className={cn(
                      "h-8 gap-2 text-xs group-data-[collapsible=icon]/sidebar:justify-center",
                      isJobRunning && !isActive && "bg-cobalt/[0.06] text-foreground",
                    )}
                    data-testid={`sidebar-job-${job.id}`}
                    isActive={isActive}
                    render={
                      <Link
                        params={{ jobId: job.id }}
                        preload="intent"
                        preloadDelay={30}
                        to="/pipelines/jobs/$jobId"
                        onClick={handleNavigate}
                      />
                    }
                    tooltip={`${job.pipelineName} · ${elapsed}`}
                  >
                    {renderStatusIndicator(job.state)}
                    <span className="min-w-0 flex-1 truncate font-medium group-data-[collapsible=icon]/sidebar:hidden">
                      {job.pipelineName}
                    </span>
                    {sidebarState !== "collapsed" && elapsed ? (
                      <span
                        className={cn(
                          "shrink-0 font-mono text-[10.5px] tabular-nums",
                          isJobRunning ? "text-cobalt" : "text-muted-foreground",
                        )}
                      >
                        {elapsed}
                      </span>
                    ) : null}
                  </SidebarMenuButton>
                </SidebarMenuItem>
              );
            })}
          </SidebarMenu>
        </SidebarGroupContent>
      </SidebarGroup>
    </>
  );
};
