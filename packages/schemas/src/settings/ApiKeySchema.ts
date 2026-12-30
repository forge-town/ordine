import { z } from "zod/v4";

export const ApiKeySummarySchema = z.object({
  id: z.string().min(1),
  name: z.string().min(1).max(80),
  prefix: z.string().min(1),
  lastFour: z.string().length(4),
  enabled: z.boolean(),
  createdAt: z.string(),
  lastUsedAt: z.string().nullable(),
});
export type ApiKeySummary = z.infer<typeof ApiKeySummarySchema>;

export const CreateApiKeyRequestSchema = z.object({
  name: z.string().trim().min(1).max(80),
});
export type CreateApiKeyRequest = z.infer<typeof CreateApiKeyRequestSchema>;

export const CreateApiKeyResponseSchema = z.object({
  key: ApiKeySummarySchema,
  secret: z.string().min(1),
});
export type CreateApiKeyResponse = z.infer<typeof CreateApiKeyResponseSchema>;

export const UpdateApiKeyRequestSchema = z
  .object({
    name: z.string().trim().min(1).max(80).optional(),
    enabled: z.boolean().optional(),
  })
  .refine((value) => value.name !== undefined || value.enabled !== undefined, {
    message: "At least one field must be provided.",
  });
export type UpdateApiKeyRequest = z.infer<typeof UpdateApiKeyRequestSchema>;

export const ApiKeysListResponseSchema = z.object({
  keys: z.array(ApiKeySummarySchema),
  hasEnabledKey: z.boolean(),
});
export type ApiKeysListResponse = z.infer<typeof ApiKeysListResponseSchema>;
