import {
  DEFAULT_WORKSPACE_ID,
  type PipelineAgentEntrypoint,
  type PipelineAgentMode,
  type PipelineAgentSessionStatus,
  type PipelineGraphSnapshot,
} from "@repo/schemas";

import type { PipelineAgentSessionsServiceBindings } from "../../contracts";
export const createCreateSessionMethod =
  (
    serviceBindings: Pick<PipelineAgentSessionsServiceBindings, "sessionsDao" | "pipelinesService">,
  ) =>
  async (input: {
    workspaceId?: string;
    entrypoint: PipelineAgentEntrypoint;
    mode: PipelineAgentMode;
    pipelineId?: string | null;
    snapshot?: PipelineGraphSnapshot | null;
  }) => {
    const workspaceId = input.workspaceId ?? DEFAULT_WORKSPACE_ID;
    if (input.pipelineId) {
      const pipeline = await serviceBindings.pipelinesService.getById(input.pipelineId);
      if (!pipeline || pipeline.workspaceId !== workspaceId)
        throw new Error("Pipeline not found in workspace");
    }

    return serviceBindings.sessionsDao.create({
      workspaceId,
      id: crypto.randomUUID(),
      entrypoint: input.entrypoint,
      mode: input.mode,
      status: "draft" satisfies PipelineAgentSessionStatus,
      pipelineId: input.pipelineId ?? null,
      snapshot: input.snapshot ?? null,
      latestProposalId: null,
      approvedProposalId: null,
      createdPipelineId: null,
    });
  };
