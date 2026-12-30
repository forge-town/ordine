import { z } from "zod/v4";
import { LenientNodeRunStatusSchema } from "./NodeRunStatusSchema";
import { AgentRuntimeSchema } from "../../agent-runtime/AgentRuntimeSchema";
import { NodeExecutionOverridesSchema } from "../../execution/ExecutionOptionsSchema";

export const OperationNodeDataSchema = z.object({
  label: z.string(),
  nodeType: z.literal("operation"),
  operationId: z.string(),
  operationName: z.string(),
  status: LenientNodeRunStatusSchema,
  config: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
  notes: z.string().optional(),
  agentId: z.string().optional(),
  agentRuntime: AgentRuntimeSchema.optional(),
  executionOverrides: NodeExecutionOverridesSchema.optional(),
  failurePolicy: z.enum(["required", "best_effort"]).optional(),
  gateCriteria: z.string().max(4000).optional(),
  checkpoint: z.boolean().optional(),
  loopEnabled: z.boolean().optional(),
  maxLoopCount: z.number().int().min(1).max(20).optional(),
  loopConditionPrompt: z.string().optional(),
});
export type OperationNodeData = z.infer<typeof OperationNodeDataSchema>;
