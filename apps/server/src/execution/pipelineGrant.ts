import { z } from "zod/v4";
import { hashExecutionJson } from "@repo/models";
import { ExecutionIdentifierSchema, type PreparedRun } from "@repo/schemas";

// Loaded from the node operator's private configuration, never from an HTTP request.
export const PipelineGrantSchema = z.strictObject({
  subjectId: ExecutionIdentifierSchema,
  workspaceId: ExecutionIdentifierSchema,
  token: z.string().regex(/^[A-Za-z0-9_-]{43,128}$/u),
  pipelines: z
    .array(
      z.strictObject({
        id: ExecutionIdentifierSchema,
        revision: z.number().int().positive(),
        fingerprint: z.string().regex(/^[a-f0-9]{64}$/u),
      }),
    )
    .min(1)
    .max(64),
});
export type PipelineGrant = z.infer<typeof PipelineGrantSchema>;

// Only invocation data is variable. Pin executable hashes, capabilities, model,
// credential references, immutable operation bodies, graph and runtime settings.
export const pipelineFingerprint = (run: PreparedRun) =>
  hashExecutionJson({
    apiVersion: run.apiVersion,
    workspaceId: run.workspaceId,
    pipeline: run.pipeline,
    operations: run.operations,
    resolvedNodes: run.resolvedNodes,
    credentialRefs: run.credentialRefs,
    deliveryRequirements: run.deliveryRequirements,
  });

export const checkPipelineGrant = (grant: PipelineGrant, run: PreparedRun) => {
  if (run.subjectId !== grant.subjectId) return undefined;
  const fingerprint = pipelineFingerprint(run);
  if (
    grant.workspaceId !== run.workspaceId ||
    !grant.pipelines.some(
      (entry) =>
        entry.id === run.pipeline.id &&
        entry.revision === run.pipeline.revision &&
        entry.fingerprint === fingerprint,
    )
  )
    return false;

  return fingerprint;
};
