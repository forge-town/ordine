import { z } from "zod/v4";

export const EndDeliveryModeSchema = z.enum(["return", "http", "both"]);
export type EndDeliveryMode = z.infer<typeof EndDeliveryModeSchema>;

export const EndHttpBodyModeSchema = z.enum(["json_envelope", "raw_content"]);
export type EndHttpBodyMode = z.infer<typeof EndHttpBodyModeSchema>;

/** End node marks pipeline/branch completion and does not participate in I/O delivery. */
export const EndNodeDataSchema = z.object({
  nodeType: z.literal("end"),
  label: z.string(),
  description: z.string().optional(),
  // Optional legacy fields retained strictly for backward-compatible parsing of older saved pipelines.
  deliveryMode: EndDeliveryModeSchema.optional(),
  httpUrl: z.string().optional(),
  httpMethod: z.enum(["POST", "PUT", "PATCH"]).optional(),
  httpHeaders: z.record(z.string(), z.string()).optional(),
  httpBodyMode: EndHttpBodyModeSchema.optional(),
  httpTimeoutMs: z.number().int().min(1000).max(120_000).optional(),
  failurePolicy: z.enum(["required", "best_effort"]).optional(),
});
export type EndNodeData = z.infer<typeof EndNodeDataSchema>;
