import { z } from "zod/v4";

export const DEFAULT_WORKSPACE_ID = "default";
export const WorkspaceIdSchema = z.string().trim().min(1).max(128);
export const WorkspaceFilterSchema = z
  .object({ workspaceId: WorkspaceIdSchema.optional() })
  .optional();

export const WorkspaceSchema = z.object({
  id: WorkspaceIdSchema,
  name: z.string().min(1),
  description: z.string().default(""),
  createdAt: z.coerce.date(),
  updatedAt: z.coerce.date(),
});
export type Workspace = z.infer<typeof WorkspaceSchema>;

export const CreateWorkspaceSchema = WorkspaceSchema.omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});
export type CreateWorkspaceInput = z.infer<typeof CreateWorkspaceSchema>;

export const UpdateWorkspaceSchema = CreateWorkspaceSchema.partial();
export type UpdateWorkspaceInput = z.infer<typeof UpdateWorkspaceSchema>;
