import { z } from "zod/v4";

export const LIFECYCLE_NODE_TYPE_ENUM = {
  START: "start",
  END: "end",
} as const;
export const LifecycleNodeTypeSchema = z.enum(LIFECYCLE_NODE_TYPE_ENUM);
export type LifecycleNodeType = z.infer<typeof LifecycleNodeTypeSchema>;
