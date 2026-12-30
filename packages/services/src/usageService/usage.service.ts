import { createUsageDao, type DbConnection } from "@repo/models";

import {
  createGetAnalyticsMethod,
  createGetSummaryMethod,
  createGetDailyTokenSeriesMethod,
  createGetByPipelineMethod,
  createGetByAgentMethod,
} from "./methods";

export const createUsageService = (db: DbConnection) => {
  const dao = createUsageDao(db);

  return {
    getAnalytics: createGetAnalyticsMethod(dao),
    getExecutionJobSnapshot: (jobId: string) => dao.getExecutionJobSnapshot(jobId),
    getSummary: createGetSummaryMethod(dao),
    getDailyTokenSeries: createGetDailyTokenSeriesMethod(dao),
    getByPipeline: createGetByPipelineMethod(dao),
    getByAgent: createGetByAgentMethod(dao),
  };
};
