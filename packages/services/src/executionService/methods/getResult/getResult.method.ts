import { operationSessions } from "../../helpers/operationSessions";
import { ExecutionJobResultSchema, type ExecutionPrincipal } from "@repo/schemas";

import type { ExecutionApiServiceBindings } from "../../contracts";
export const createGetResultMethod =
  (serviceBindings: Pick<ExecutionApiServiceBindings, "scoped" | "requireJob" | "deps">) =>
  (principal: ExecutionPrincipal, id: string) =>
    (0, serviceBindings.scoped)(principal, "execution:read", async (identity) => {
      const job = await (0, serviceBindings.requireJob)(identity, id);
      const jobIdentity = { workspaceId: job.workspaceId, subjectId: job.subjectId };
      const [result, prepared, attempts, artifacts, diagnostics] = await Promise.all([
        serviceBindings.deps.repository.getPipelineRun(identity, job.id),
        serviceBindings.deps.repository.getPrepared(jobIdentity, job.preparedRunId),
        serviceBindings.deps.jobs.listAttempts(identity, job.id),
        serviceBindings.deps.jobs.listArtifacts(identity, job.id),
        serviceBindings.deps.jobs.listAttemptDiagnostics(identity, job.id),
      ]);
      if (!prepared) throw new Error("Missing approved execution snapshot");

      return ExecutionJobResultSchema.parse({
        jobId: job.id,
        sessions: operationSessions(
          job.id,
          prepared,
          attempts,
          artifacts.map((row) => row.metadata),
          diagnostics,
        ),
        state: job.state,
        outputs: result?.outputs ?? null,
        warnings: job.warnings,
        artifacts: artifacts.map((row) => row.metadata),
      });
    });
