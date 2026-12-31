import { z } from "zod/v4";
import { ExecutionIdentifierSchema } from "./ExecutionProtocolSchema";

export const ExecutionScopeSchema = z.enum([
  "definitions:read",
  "definitions:write",
  "execution:submit",
  "execution:approve",
  "execution:read",
  "execution:control",
  "artifacts:read",
  "artifacts:import",
]);
export type ExecutionScope = z.infer<typeof ExecutionScopeSchema>;

export const ExecutionTriggerKindSchema = z.enum([
  "desktop",
  "api_key",
  "grant",
  "http_trigger",
  "schedule",
  "agent",
  "unknown",
]);
export type ExecutionTriggerKind = z.infer<typeof ExecutionTriggerKindSchema>;

export const ExecutionTriggerMetadataSchema = z.strictObject({
  kind: ExecutionTriggerKindSchema,
  label: z.string().min(1).max(120),
  actorId: z.string().min(1).max(128).optional(),
  remote: z.boolean().default(false),
  viaRelay: z.boolean().default(false),
});
export type ExecutionTriggerMetadata = z.infer<typeof ExecutionTriggerMetadataSchema>;

/** Constructed by authentication middleware, never accepted from execution request bodies. */
export const ExecutionPrincipalSchema = z.strictObject({
  subjectId: ExecutionIdentifierSchema,
  workspaceId: ExecutionIdentifierSchema,
  scopes: z.array(ExecutionScopeSchema).max(8),
  directPipelineRun: z.literal(true).optional(),
  includeWorkspaceSubjects: z.boolean().optional(),
  triggeredBy: ExecutionTriggerMetadataSchema.optional(),
});
export type ExecutionPrincipal = z.infer<typeof ExecutionPrincipalSchema>;
