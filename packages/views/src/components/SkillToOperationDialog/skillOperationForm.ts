import { z } from "zod/v4";
import { TemplateContentTypeSchema } from "@repo/schemas";

export const templateContentTypes = TemplateContentTypeSchema.options;
export const outputItemSchema = z.object({
  name: z.string().min(1),
  contentType: TemplateContentTypeSchema,
});
export const formSchema = z.object({
  name: z.string().min(1),
  description: z.string(),
  outputs: z.array(outputItemSchema),
});
export type FormValues = z.infer<typeof formSchema>;
export const handleSubmitEmpty = () => {
  // no-op: SkillStepListEditor uses onSaveAsOperations / onGeneratePipeline instead
};
