import { z } from "zod/v4";
import { publicProcedure, router } from "../init";
import { usageService } from "../services";
import { unwrapResult } from "./result";

const rangeSchema = z.object({
  from: z.coerce.date(),
  to: z.coerce.date(),
  workspaceId: z.string().min(1).optional(),
});

export const usageRouter = router({
  getAnalytics: publicProcedure
    .input(rangeSchema)
    .query(async ({ input }) => unwrapResult(await usageService.getAnalytics(input))),

  getSummary: publicProcedure
    .input(rangeSchema)
    .query(async ({ input }) => unwrapResult(await usageService.getSummary(input))),

  getDailyTokenSeries: publicProcedure
    .input(rangeSchema)
    .query(async ({ input }) => unwrapResult(await usageService.getDailyTokenSeries(input))),

  getByPipeline: publicProcedure
    .input(rangeSchema)
    .query(async ({ input }) => unwrapResult(await usageService.getByPipeline(input))),

  getByAgent: publicProcedure
    .input(rangeSchema)
    .query(async ({ input }) => unwrapResult(await usageService.getByAgent(input))),
});
