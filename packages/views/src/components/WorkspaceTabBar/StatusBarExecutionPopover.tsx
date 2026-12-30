import { useRouterState } from "@tanstack/react-router";
import { ExecutionHistoryPopover } from "./ExecutionHistoryPopover";
import { useWorkspaceExecutionJobs } from "./useWorkspaceExecutionJobs";

export const StatusBarExecutionPopover = () => {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const { activeJobs, completedJobs, nowMs, pipelineNodesById, retryingStepKey, handleRetryStep } =
    useWorkspaceExecutionJobs();

  return (
    <ExecutionHistoryPopover
      compact
      activeJobs={activeJobs}
      align="start"
      completedJobs={completedJobs}
      currentPath={pathname}
      nowMs={nowMs}
      pipelineNodesById={pipelineNodesById}
      retryingStepKey={retryingStepKey}
      side="top"
      onRetryStep={handleRetryStep}
    />
  );
};
