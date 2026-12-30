import { Hono, type Context } from "hono";
import { z } from "zod/v4";
import { agentRuntimesService, usageService } from "../services.js";
import { collectModelQuotas } from "../lib/modelQuotas.js";
import { resultJson, validationErrorJson } from "./result.js";

export const usageRoutes = new Hono();

const rangeQuerySchema = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  workspaceId: z.string().min(1).optional(),
});

const parseRange = (c: Context) =>
  rangeQuerySchema.safeParse({
    from: c.req.query("from"),
    to: c.req.query("to"),
    workspaceId: c.req.query("workspaceId") || undefined,
  });

usageRoutes.get("/analytics", async (c) => {
  const parsed = parseRange(c);
  if (!parsed.success) return validationErrorJson(c);

  const result = await usageService.getAnalytics(parsed.data);

  return resultJson(c, result);
});

usageRoutes.get("/summary", async (c) => {
  const parsed = parseRange(c);
  if (!parsed.success) return validationErrorJson(c);

  const result = await usageService.getSummary(parsed.data);

  return resultJson(c, result);
});

usageRoutes.get("/daily-token-series", async (c) => {
  const parsed = parseRange(c);
  if (!parsed.success) return validationErrorJson(c);

  const result = await usageService.getDailyTokenSeries(parsed.data);

  return resultJson(c, result);
});

usageRoutes.get("/by-pipeline", async (c) => {
  const parsed = parseRange(c);
  if (!parsed.success) return validationErrorJson(c);

  const result = await usageService.getByPipeline(parsed.data);

  return resultJson(c, result);
});

usageRoutes.get("/by-agent", async (c) => {
  const parsed = parseRange(c);
  if (!parsed.success) return validationErrorJson(c);

  const result = await usageService.getByAgent(parsed.data);

  return resultJson(c, result);
});

usageRoutes.get("/quotas", async (c) => {
  const forceRefresh = c.req.query("refresh") === "1" || c.req.query("refresh") === "true";
  const savedRuntimes = await agentRuntimesService.getAll().catch(() => []);
  const runtimeEnv: Record<string, string> = {};
  for (const runtime of savedRuntimes) {
    if (runtime.connection.mode === "local" && runtime.connection.env) {
      for (const [key, value] of Object.entries(runtime.connection.env)) {
        if (key.trim() && value.trim()) runtimeEnv[key.trim()] = value.trim();
      }
    }
  }
  const data = await collectModelQuotas({
    forceRefresh,
    runtimeEnv,
    getSummary: async (range) => {
      const result = await usageService.getAnalytics(range);
      if (result.isOk()) {
        return {
          runCount: result.value.summary.runCount,
          totalTokens: result.value.summary.totalTokens,
        };
      }
      const fallback = await usageService.getSummary(range);
      if (fallback.isErr()) return { runCount: 0, totalTokens: 0 };

      return fallback.value;
    },
  });

  return c.json(data);
});
