import { ResultAsync } from "neverthrow";
import type { createUsageDao, UsageDateRange } from "@repo/models";
import { toServiceError } from "../../../serviceErrors";
import { aggregateExecutionUsage } from "../../helpers/aggregateExecutionUsage";

export const createGetAnalyticsMethod = (dao: ReturnType<typeof createUsageDao>) =>
  function getAnalytics(range: UsageDateRange) {
    return ResultAsync.fromPromise(dao.getExecutionUsageRows(range), (error) =>
      toServiceError(error, "Get usage analytics"),
    ).map((dataset) => aggregateExecutionUsage(dataset, range));
  };
