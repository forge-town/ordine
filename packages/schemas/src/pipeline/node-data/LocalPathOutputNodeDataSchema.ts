import { z } from "zod/v4";
import { OutputModeSchema } from "./OutputModeSchema";

export const OutputStorageModeSchema = z.enum(["artifact", "http"]);
export type OutputStorageMode = z.infer<typeof OutputStorageModeSchema>;

export const OutputHttpBodyModeSchema = z.enum(["json_envelope", "raw_content"]);
export type OutputHttpBodyMode = z.infer<typeof OutputHttpBodyModeSchema>;

export const LocalPathOutputNodeDataSchema = z.object({
  label: z.string(),
  nodeType: z.literal("output-local-path"),
  localPath: z
    .string()
    .describe(
      "Local output directory when writing to disk. Leave empty for managed artifact or HTTP delivery.",
    ),
  storage: OutputStorageModeSchema.optional(),
  outputFileName: z
    .string()
    .optional()
    .describe("Base filename for local file or managed artifact output."),
  outputMode: OutputModeSchema.optional(),
  httpUrl: z.string().optional(),
  httpMethod: z.enum(["POST", "PUT", "PATCH"]).optional(),
  httpHeaders: z.record(z.string(), z.string()).optional(),
  httpBodyMode: OutputHttpBodyModeSchema.optional(),
  httpTimeoutMs: z.number().int().min(1000).max(120_000).optional(),
  failurePolicy: z.enum(["required", "best_effort"]).optional(),
  description: z.string().optional(),
});
export type LocalPathOutputNodeData = z.infer<typeof LocalPathOutputNodeDataSchema>;
