import { WorkspaceIdSchema } from "../workspace";
import { z } from "zod/v4";
import { PipelineNodeSchema } from "./node/PipelineNodeSchema";
import { PipelineEdgeSchema } from "./edge/PipelineEdgeSchema";
import { PipelineStatusSchema } from "./PipelineStatusSchema";

export const PipelineSchema = z.object({
  id: z.string(),
  workspaceId: WorkspaceIdSchema.optional(),
  name: z.string(),
  description: z.string().default(""),
  sharedContext: z.string().default(""),
  tags: z.array(z.string()),
  timeoutMs: z.number().nullable(),
  status: PipelineStatusSchema.optional(),
  version: z.number().int().positive().optional(),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
  nodes: z.array(PipelineNodeSchema),
  edges: z.array(PipelineEdgeSchema),
});
export type PipelineData = z.infer<typeof PipelineSchema>;
