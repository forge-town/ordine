import { z } from "zod/v4";

export const StartTriggerTypeSchema = z.enum(["manual", "http", "schedule"]);
export type StartTriggerType = z.infer<typeof StartTriggerTypeSchema>;

export const StartHttpAuthModeSchema = z.enum(["webhook_token", "bearer", "none"]);
export type StartHttpAuthMode = z.infer<typeof StartHttpAuthModeSchema>;

export const StartNodeDataSchema = z.object({
  nodeType: z.literal("start"),
  label: z.string(),
  triggerType: StartTriggerTypeSchema.default("manual"),
  httpMethod: z.enum(["POST", "PUT"]).default("POST"),
  httpAuthMode: StartHttpAuthModeSchema.default("webhook_token"),
  webhookToken: z.string().optional(),
  cronExpression: z.string().optional(),
  defaultPayload: z.string().default(""),
  payloadFormat: z.enum(["text", "json"]).default("text"),
  description: z.string().optional(),
});
export type StartNodeData = z.infer<typeof StartNodeDataSchema>;
