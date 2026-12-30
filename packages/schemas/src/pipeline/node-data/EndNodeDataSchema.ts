import { z } from "zod/v4";

export const EndDeliveryModeSchema = z.enum(["return", "http", "both"]);
export type EndDeliveryMode = z.infer<typeof EndDeliveryModeSchema>;

export const EndHttpBodyModeSchema = z.enum(["json_envelope", "raw_content"]);
export type EndHttpBodyMode = z.infer<typeof EndHttpBodyModeSchema>;

export const EndNodeDataSchema = z.object({
  nodeType: z.literal("end"),
  label: z.string(),
  deliveryMode: EndDeliveryModeSchema.default("return"),
  httpUrl: z.string().default(""),
  httpMethod: z.enum(["POST", "PUT", "PATCH"]).default("POST"),
  httpHeaders: z.record(z.string(), z.string()).default({}),
  httpBodyMode: EndHttpBodyModeSchema.default("json_envelope"),
  httpTimeoutMs: z.number().int().min(1000).max(120_000).default(15_000),
  failurePolicy: z.enum(["required", "best_effort"]).default("required"),
  description: z.string().optional(),
});
export type EndNodeData = z.infer<typeof EndNodeDataSchema>;
