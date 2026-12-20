import { executionText } from "../../locales/execution";
import { useOne } from "@refinedev/core";
import { useStore } from "zustand";
import type { ExecutionJob, ExecutionJobResult } from "@repo/schemas";
import { useExecutionStore } from "./_store";
export const jobLabels = executionText.zh.jobState satisfies Record<ExecutionJob["state"], string>;
export const terminalStates = ["succeeded", "failed", "cancelled", "timed_out", "interrupted"];
export const useJobData = () => {
  const jobId = useStore(useExecutionStore(), (state) => state.selectedJobId);
  const job = useOne<ExecutionJob>({
    resource: "jobs",
    id: jobId ?? "none",
    queryOptions: {
      enabled: Boolean(jobId),
      retry: false,
      refetchInterval: (query) =>
        terminalStates.includes(query.state.data?.data.state ?? "") ? false : 1500,
    },
  });
  const result = useOne<ExecutionJobResult>({
    resource: "job-results",
    id: jobId ?? "none",
    queryOptions: {
      enabled: Boolean(jobId),
      retry: false,
      refetchInterval: (query) =>
        terminalStates.includes(query.state.data?.data.state ?? "") ? false : 1500,
    },
  });

  return {
    jobId,
    job,
    result,
    live: Boolean(job.result && !terminalStates.includes(job.result.state)),
  };
};
