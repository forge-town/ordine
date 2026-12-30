import { z } from "zod/v4";

export const UsageTokenBreakdownSchema = z.object({
  totalTokens: z.number().nonnegative(),
  inputTokens: z.number().nonnegative(),
  cachedInputTokens: z.number().nonnegative(),
  billableInputTokens: z.number().nonnegative(),
  outputTokens: z.number().nonnegative(),
});
export type UsageTokenBreakdown = z.infer<typeof UsageTokenBreakdownSchema>;

export const UsageAnalyticsSummarySchema = UsageTokenBreakdownSchema.extend({
  runCount: z.number().int().nonnegative(),
  succeededRuns: z.number().int().nonnegative(),
  failedRuns: z.number().int().nonnegative(),
  activeRuns: z.number().int().nonnegative(),
  totalDurationMs: z.number().nonnegative(),
  avgDurationMs: z.number().nonnegative(),
  avgTokensPerRun: z.number().nonnegative(),
  activeRuntimeCount: z.number().int().nonnegative(),
  activeAgentCount: z.number().int().nonnegative(),
  activePipelineCount: z.number().int().nonnegative(),
  totalAttempts: z.number().int().nonnegative(),
  retryAttempts: z.number().int().nonnegative(),
  rawUsageEvents: z.number().int().nonnegative(),
  deduplicatedUsageEvents: z.number().int().nonnegative(),
});
export type UsageAnalyticsSummary = z.infer<typeof UsageAnalyticsSummarySchema>;

export const UsageDailyBucketSchema = UsageTokenBreakdownSchema.extend({
  date: z.string(),
  runCount: z.number().int().nonnegative(),
  succeededRuns: z.number().int().nonnegative(),
  failedRuns: z.number().int().nonnegative(),
  durationMs: z.number().nonnegative(),
});
export type UsageDailyBucket = z.infer<typeof UsageDailyBucketSchema>;

export const UsageByPipelineItemSchema = UsageTokenBreakdownSchema.extend({
  pipelineId: z.string(),
  pipelineName: z.string(),
  runCount: z.number().int().nonnegative(),
  succeededRuns: z.number().int().nonnegative(),
  failedRuns: z.number().int().nonnegative(),
  totalDurationMs: z.number().nonnegative(),
  avgDurationMs: z.number().nonnegative(),
});
export type UsageByPipelineItem = z.infer<typeof UsageByPipelineItemSchema>;

export const UsageByRuntimeItemSchema = UsageTokenBreakdownSchema.extend({
  runtime: z.string(),
  stepCount: z.number().int().nonnegative(),
  succeededSteps: z.number().int().nonnegative(),
  failedSteps: z.number().int().nonnegative(),
  retrySteps: z.number().int().nonnegative(),
  totalDurationMs: z.number().nonnegative(),
  avgDurationMs: z.number().nonnegative(),
  models: z.array(z.string()),
});
export type UsageByRuntimeItem = z.infer<typeof UsageByRuntimeItemSchema>;

export const UsageByAgentItemSchema = UsageTokenBreakdownSchema.extend({
  id: z.string(),
  kind: z.enum(["agent", "runtime"]),
  name: z.string(),
  runtime: z.string(),
  stepCount: z.number().int().nonnegative(),
  succeededSteps: z.number().int().nonnegative(),
  failedSteps: z.number().int().nonnegative(),
  totalDurationMs: z.number().nonnegative(),
  avgDurationMs: z.number().nonnegative(),
  models: z.array(z.string()),
});
export type UsageByAgentItem = z.infer<typeof UsageByAgentItemSchema>;

export const UsageAnalyticsSchema = z.object({
  summary: UsageAnalyticsSummarySchema,
  daily: z.array(UsageDailyBucketSchema),
  byPipeline: z.array(UsageByPipelineItemSchema),
  byRuntime: z.array(UsageByRuntimeItemSchema),
  byAgent: z.array(UsageByAgentItemSchema),
});
export type UsageAnalytics = z.infer<typeof UsageAnalyticsSchema>;
