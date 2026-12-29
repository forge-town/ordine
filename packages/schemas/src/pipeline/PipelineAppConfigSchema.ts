import { z } from "zod/v4";

export const PipelineAppFieldKindSchema = z.enum([
  "file",
  "folder",
  "text",
  "long",
  "choice",
  "boolean",
]);
export type PipelineAppFieldKind = z.infer<typeof PipelineAppFieldKindSchema>;

export const PipelineAppFieldSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  kind: PipelineAppFieldKindSchema,
  hint: z.string().default(""),
  required: z.boolean().default(false),
  placeholder: z.string().optional(),
  accept: z.string().optional(),
  options: z.array(z.string()).default([]),
  targetNodeId: z.string().optional(),
});
export type PipelineAppField = z.infer<typeof PipelineAppFieldSchema>;

export const PipelineAppEntrySchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  hint: z.string().default(""),
  actionLabel: z.string().min(1),
  fields: z.array(PipelineAppFieldSchema).default([]),
});
export type PipelineAppEntry = z.infer<typeof PipelineAppEntrySchema>;

export const PipelineAppGateSchema = z.object({
  nodeId: z.string().min(1),
  title: z.string().min(1),
  hint: z.string().default(""),
  confirmLabel: z.string().min(1),
  allowRevision: z.boolean().default(true),
});
export type PipelineAppGate = z.infer<typeof PipelineAppGateSchema>;

export const PipelineAppConfigSchema = z.object({
  enabled: z.boolean().default(false),
  title: z.string().default(""),
  summary: z.string().default(""),
  actionLabel: z.string().default("开始运行"),
  entries: z.array(PipelineAppEntrySchema).default([]),
  gates: z.array(PipelineAppGateSchema).default([]),
});
export type PipelineAppConfig = z.infer<typeof PipelineAppConfigSchema>;
