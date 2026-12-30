import { createStore } from "zustand/vanilla";
import type { ExecutionJobSummary } from "@repo/schemas";

export interface OptimisticJobRegistration {
  jobId: string;
  pipelineId: string;
  pipelineName: string;
  pipelineRevision: number;
  requestId: string;
  workspaceId: string;
  preparedRunId?: string;
}

export interface ExecutionActivityState {
  refreshVersion: number;
  activeJobCount: number;
  optimisticJobs: ExecutionJobSummary[];
  recentlyStartedJobIds: string[];
  notifyJobsChanged: (jobId?: string) => void;
  setActiveJobCount: (count: number) => void;
  registerOptimisticJob: (input: OptimisticJobRegistration) => void;
  reconcileOptimisticJobs: (serverJobIds: readonly string[]) => void;
  reset: () => void;
}

const createOptimisticSummary = (input: OptimisticJobRegistration): ExecutionJobSummary => {
  const nowIso = new Date().toISOString();

  return {
    apiVersion: 2,
    id: input.jobId,
    preparedRunId: input.preparedRunId ?? input.jobId,
    revision: 0,
    state: "running",
    createdAt: nowIso,
    startedAt: nowIso,
    finishedAt: null,
    deadlineAt: null,
    waitingDeadlineAt: null,
    stopReason: null,
    error: null,
    warnings: [],
    pipelineId: input.pipelineId,
    workspaceId: input.workspaceId,
    pipelineName: input.pipelineName,
    pipelineRevision: input.pipelineRevision,
    requestId: input.requestId,
  };
};

export const executionActivityStore = createStore<ExecutionActivityState>((set) => ({
  refreshVersion: 0,
  activeJobCount: 0,
  optimisticJobs: [],
  recentlyStartedJobIds: [],
  setActiveJobCount: (count) =>
    set((state) => (state.activeJobCount === count ? state : { activeJobCount: count })),
  notifyJobsChanged: (jobId) =>
    set((state) => ({
      refreshVersion: state.refreshVersion + 1,
      recentlyStartedJobIds:
        jobId && !state.recentlyStartedJobIds.includes(jobId)
          ? [jobId, ...state.recentlyStartedJobIds].slice(0, 20)
          : state.recentlyStartedJobIds,
    })),
  registerOptimisticJob: (input) =>
    set((state) => {
      const summary = createOptimisticSummary(input);
      const filtered = state.optimisticJobs.filter((item) => item.id !== summary.id);

      return {
        refreshVersion: state.refreshVersion + 1,
        optimisticJobs: [summary, ...filtered].slice(0, 12),
        recentlyStartedJobIds: [
          summary.id,
          ...state.recentlyStartedJobIds.filter((id) => id !== summary.id),
        ].slice(0, 20),
      };
    }),
  reconcileOptimisticJobs: (serverJobIds) =>
    set((state) => {
      if (state.optimisticJobs.length === 0) return state;
      const serverSet = new Set(serverJobIds);
      const remaining = state.optimisticJobs.filter((item) => !serverSet.has(item.id));
      if (remaining.length === state.optimisticJobs.length) return state;

      return { optimisticJobs: remaining };
    }),
  reset: () =>
    set({ refreshVersion: 0, activeJobCount: 0, optimisticJobs: [], recentlyStartedJobIds: [] }),
}));

export const notifyExecutionJobsChanged = (jobId?: string) => {
  executionActivityStore.getState().notifyJobsChanged(jobId);
};

export const setActiveExecutionJobCount = (count: number) => {
  executionActivityStore.getState().setActiveJobCount(count);
};

export const registerOptimisticExecutionJob = (input: OptimisticJobRegistration) => {
  executionActivityStore.getState().registerOptimisticJob(input);
};

export const reconcileOptimisticExecutionJobs = (serverJobIds: readonly string[]) => {
  executionActivityStore.getState().reconcileOptimisticJobs(serverJobIds);
};
