import { z } from "zod/v4";
import {
  ExecutionApiVersionSchema,
  ExecutionIdentifierSchema,
  ExecutionTimestampSchema,
  ExecutionRequestIdSchema,
  ExecutionRevisionSchema,
} from "./ExecutionProtocolSchema";
import { ExecutionNodeStateSchema } from "./ExecutionNodeStateSchema";
import { ExecutionJobStateSchema } from "./ExecutionJobStateSchema";
import { ExecutionErrorSchema, ExecutionWarningsSchema } from "./ExecutionErrorSchema";
import { ExecutionPortValuesSchema } from "./ExecutionValueSchema";
import { ExecutionArtifactSchema } from "./ExecutionArtifactSchema";
import { ExecutionJsonObjectSchema } from "./ExecutionPortDefinitionSchema";
import { ExecutionTriggerMetadataSchema } from "./ExecutionPrincipalSchema";

export const ExecutionJobSchema = z.strictObject({
  apiVersion: ExecutionApiVersionSchema,
  id: ExecutionIdentifierSchema,
  preparedRunId: ExecutionIdentifierSchema,
  revision: z.number().int().nonnegative(),
  state: ExecutionJobStateSchema,
  createdAt: ExecutionTimestampSchema,
  startedAt: ExecutionTimestampSchema.nullable(),
  finishedAt: ExecutionTimestampSchema.nullable(),
  deadlineAt: ExecutionTimestampSchema.nullable(),
  waitingDeadlineAt: ExecutionTimestampSchema.nullable(),
  stopReason: z.enum(["cancelled", "timed_out"]).nullable(),
  error: ExecutionErrorSchema.nullable(),
  warnings: ExecutionWarningsSchema,
});
export type ExecutionJob = z.infer<typeof ExecutionJobSchema>;

/** Names and revisions describe the approved snapshot, never the latest authoring draft. */
export const ExecutionJobSummarySchema = ExecutionJobSchema.extend({
  pipelineId: ExecutionIdentifierSchema,
  workspaceId: ExecutionIdentifierSchema.optional(),
  sourceOperationId: ExecutionIdentifierSchema.optional(),
  pipelineName: z.string().min(1).max(240),
  pipelineRevision: ExecutionRevisionSchema,
  requestId: ExecutionRequestIdSchema,
  subjectId: ExecutionIdentifierSchema.optional(),
  triggeredBy: ExecutionTriggerMetadataSchema.optional(),
});
export type ExecutionJobSummary = z.infer<typeof ExecutionJobSummarySchema>;

export const ExecutionEventSchema = z.strictObject({
  sequence: z.number().int().positive(),
  jobId: ExecutionIdentifierSchema,
  nodeId: ExecutionIdentifierSchema.nullable(),
  attemptId: ExecutionIdentifierSchema.nullable(),
  type: ExecutionIdentifierSchema,
  payload: ExecutionJsonObjectSchema,
  createdAt: ExecutionTimestampSchema,
});
export type ExecutionEvent = z.infer<typeof ExecutionEventSchema>;

export const OperationSessionAttemptSchema = z.strictObject({
  verificationMs: z.number().int().nonnegative().optional(),
  processMs: z.number().int().nonnegative().optional(),
  nativeSessionId: z.string().min(1).max(256).optional(),
  id: ExecutionIdentifierSchema,
  number: z.number().int().positive(),
  state: ExecutionNodeStateSchema,
  startedAt: ExecutionTimestampSchema.nullable(),
  finishedAt: ExecutionTimestampSchema.nullable(),
  inputPorts: z.array(z.string()),
  outputPorts: z.array(z.string()),
  error: ExecutionErrorSchema.nullable(),
  artifactIds: z.array(ExecutionIdentifierSchema),
});
export const OperationSessionSchema = z.strictObject({
  id: z.string().min(1),
  nodeId: ExecutionIdentifierSchema,
  operationId: ExecutionIdentifierSchema,
  operationName: z.string(),
  purpose: z.string(),
  requiredOutputs: z.array(z.string()),
  operationRevision: ExecutionRevisionSchema,
  executor: z.enum(["script", "agent", "builtin"]),
  iteration: z.number().int().positive(),
  attempts: z.array(OperationSessionAttemptSchema).min(1),
});
export type OperationSession = z.infer<typeof OperationSessionSchema>;
export const ExecutionJobResultSchema = z.strictObject({
  jobId: ExecutionIdentifierSchema,
  state: ExecutionJobStateSchema,
  outputs: ExecutionPortValuesSchema.nullable(),
  sessions: z.array(OperationSessionSchema).default([]),
  artifacts: z.array(ExecutionArtifactSchema).max(1000),
  warnings: ExecutionWarningsSchema,
});
export type ExecutionJobResult = z.infer<typeof ExecutionJobResultSchema>;

export const ExecutionJobControlSchema = z.strictObject({
  action: z.enum(["pause", "resume", "cancel"]),
});

export const ExecutionJobRetryStepSchema = z.strictObject({
  nodeId: ExecutionIdentifierSchema,
});
export type ExecutionJobRetryStepInput = z.infer<typeof ExecutionJobRetryStepSchema>;
