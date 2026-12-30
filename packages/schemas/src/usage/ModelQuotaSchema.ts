import { z } from "zod/v4";

export const QuotaWindowSchema = z.object({
  id: z.string().min(1),
  label: z.string().min(1),
  usedPercent: z.number().min(0).max(100),
  remainingPercent: z.number().min(0).max(100),
  resetAt: z.string().nullable(),
  resetAfterSeconds: z.number().int().nonnegative().nullable(),
});
export type QuotaWindow = z.infer<typeof QuotaWindowSchema>;

export const QuotaCreditSchema = z.object({
  balance: z.number().nullable(),
  currency: z.string().min(1),
  unlimited: z.boolean(),
  label: z.string().optional(),
});
export type QuotaCredit = z.infer<typeof QuotaCreditSchema>;

export const ProviderQuotaStatusSchema = z.enum([
  "ok",
  "warning",
  "exhausted",
  "configured",
  "error",
]);
export type ProviderQuotaStatus = z.infer<typeof ProviderQuotaStatusSchema>;

export const ProviderQuotaSchema = z.object({
  id: z.string().min(1),
  provider: z.string().min(1),
  name: z.string().min(1),
  plan: z.string().nullable(),
  status: ProviderQuotaStatusSchema,
  primaryWindow: QuotaWindowSchema.nullable(),
  secondaryWindow: QuotaWindowSchema.nullable(),
  credits: QuotaCreditSchema.nullable(),
  defaultModel: z.string().nullable(),
  errorMessage: z.string().nullable(),
  updatedAt: z.string().min(1),
});
export type ProviderQuota = z.infer<typeof ProviderQuotaSchema>;

export const ModelQuotasResponseSchema = z.object({
  providers: z.array(ProviderQuotaSchema),
  todayTokens: z.number().int().nonnegative(),
  todayRuns: z.number().int().nonnegative(),
  monthTokens: z.number().int().nonnegative(),
  monthRuns: z.number().int().nonnegative(),
  fetchedAt: z.string().min(1),
});
export type ModelQuotasResponse = z.infer<typeof ModelQuotasResponseSchema>;
