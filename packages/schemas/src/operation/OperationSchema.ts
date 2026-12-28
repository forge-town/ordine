import { WorkspaceIdSchema } from "../workspace";
import { z } from "zod/v4";
import { OperationConfigSchema } from "./OperationConfigSchema";
import { ObjectNodeTypeSchema } from "../pipeline/node/ObjectNodeTypeSchema";
import { MetaSchema } from "../meta";

export const OperationSchema = z.object({
  id: z.string(),
  workspaceId: WorkspaceIdSchema.optional(),
  name: z.string(),
  description: z.string().default(""),
  config: OperationConfigSchema,
  acceptedObjectTypes: z
    .array(ObjectNodeTypeSchema)
    .default(["file", "folder", "github-project", "prompt"]),
  sourceSkillId: z.string().optional(),
  meta: MetaSchema.optional(),
});
export type Operation = z.infer<typeof OperationSchema>;
