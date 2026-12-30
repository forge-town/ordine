import { z } from "zod/v4";

export const AgentInputAttachmentSchema = z.object({
  kind: z.literal("image"),
  filename: z.string().optional(),
  mediaType: z.string(),
  dataBase64: z.string(),
});

export type AgentInputAttachment = z.infer<typeof AgentInputAttachmentSchema>;
