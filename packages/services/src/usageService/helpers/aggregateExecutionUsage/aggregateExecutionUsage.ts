import type {
  ExecutionUsageAttemptRow,
  ExecutionUsageDataset,
  ExecutionUsageEventRow,
  ExecutionUsageJobRow,
  UsageDateRange,
} from "@repo/models";
import type {
  UsageAnalytics,
  UsageByAgentItem,
  UsageByPipelineItem,
  UsageByRuntimeItem,
  UsageDailyBucket,
  UsageTokenBreakdown,
} from "@repo/schemas";

const ACTIVE_JOB_STATES = new Set([
  "queued",
  "running",
  "pausing",
  "paused",
  "waiting_for_input",
  "cancelling",
]);
const FAILED_JOB_STATES = new Set(["failed", "cancelled", "timed_out", "interrupted"]);
const FAILED_ATTEMPT_STATES = new Set(["failed", "cancelled", "timed_out", "interrupted"]);
const MAX_SINGLE_DURATION_MS = 7 * 24 * 60 * 60 * 1000;
const MAX_GAP_FILL_DAYS = 120;
const DAY_MS = 24 * 60 * 60 * 1000;

const emptyTokens = (): UsageTokenBreakdown => ({
  totalTokens: 0,
  inputTokens: 0,
  cachedInputTokens: 0,
  billableInputTokens: 0,
  outputTokens: 0,
});

const addTokens = (
  target: UsageTokenBreakdown,
  delta: UsageTokenBreakdown,
): UsageTokenBreakdown => ({
  totalTokens: target.totalTokens + delta.totalTokens,
  inputTokens: target.inputTokens + delta.inputTokens,
  cachedInputTokens: target.cachedInputTokens + delta.cachedInputTokens,
  billableInputTokens: target.billableInputTokens + delta.billableInputTokens,
  outputTokens: target.outputTokens + delta.outputTokens,
});

const nonNegativeInt = (value: unknown): number =>
  typeof value === "number" && Number.isFinite(value) && value >= 0 ? Math.round(value) : 0;

const parseUsageEventPayload = (
  payload: Record<string, unknown>,
): {
  inputTokens: number;
  outputTokens: number;
  cachedInputTokens: number;
  model: string | null;
} | null => {
  const inputTokens = nonNegativeInt(payload.inputTokens);
  const outputTokens = nonNegativeInt(payload.outputTokens);
  const rawCached = nonNegativeInt(payload.cachedInputTokens);
  const cachedInputTokens = Math.min(rawCached, inputTokens);
  if (inputTokens === 0 && outputTokens === 0) return null;
  const model =
    typeof payload.model === "string" && payload.model.trim().length > 0
      ? payload.model.trim()
      : null;

  return { inputTokens, outputTokens, cachedInputTokens, model };
};

export const deduplicateAttemptUsageEvents = (
  events: ReadonlyArray<ExecutionUsageEventRow>,
): {
  tokens: UsageTokenBreakdown;
  model: string | null;
  rawEvents: number;
  deduplicatedEvents: number;
} => {
  const parsed = events
    .map((event) => parseUsageEventPayload(event.payload as Record<string, unknown>))
    .filter((item): item is NonNullable<typeof item> => item !== null);

  if (parsed.length === 0) {
    return { tokens: emptyTokens(), model: null, rawEvents: 0, deduplicatedEvents: 0 };
  }

  // Remove exact duplicate consecutive usage emissions within the same attempt.
  const uniqueEvents = parsed.filter((item, index) => {
    if (index === 0) return true;
    const prev = parsed[index - 1]!;

    return !(
      item.inputTokens === prev.inputTokens &&
      item.outputTokens === prev.outputTokens &&
      item.cachedInputTokens === prev.cachedInputTokens
    );
  });

  const totals = uniqueEvents.reduce(
    (acc, item) => {
      const billableInput = Math.max(0, item.inputTokens - item.cachedInputTokens);

      return {
        tokens: addTokens(acc.tokens, {
          totalTokens: item.inputTokens + item.outputTokens,
          inputTokens: item.inputTokens,
          cachedInputTokens: item.cachedInputTokens,
          billableInputTokens: billableInput,
          outputTokens: item.outputTokens,
        }),
        model: item.model ?? acc.model,
      };
    },
    { tokens: emptyTokens(), model: null as string | null },
  );

  return {
    tokens: totals.tokens,
    model: totals.model,
    rawEvents: parsed.length,
    deduplicatedEvents: parsed.length - uniqueEvents.length,
  };
};

const computeDurationMs = (
  startedAt: Date | null,
  finishedAt: Date | null,
  isActive: boolean,
  nowMs: number,
): number => {
  if (!startedAt) return 0;
  const startMs = startedAt.getTime();
  const endMs = finishedAt ? finishedAt.getTime() : isActive ? nowMs : null;
  if (endMs === null || !Number.isFinite(startMs) || !Number.isFinite(endMs)) return 0;

  return Math.max(0, Math.min(endMs - startMs, MAX_SINGLE_DURATION_MS));
};

const formatUtcDay = (date: Date): string => date.toISOString().slice(0, 10);

const buildDayRange = (from: Date, to: Date, earliestJobDate: Date | null): string[] => {
  const endDay = new Date(Date.UTC(to.getUTCFullYear(), to.getUTCMonth(), to.getUTCDate()));
  const rawStartDay = new Date(
    Date.UTC(from.getUTCFullYear(), from.getUTCMonth(), from.getUTCDate()),
  );
  const spanDays = Math.floor((endDay.getTime() - rawStartDay.getTime()) / DAY_MS) + 1;

  const effectiveStart =
    spanDays > MAX_GAP_FILL_DAYS
      ? earliestJobDate
        ? new Date(
            Math.max(
              Date.UTC(
                earliestJobDate.getUTCFullYear(),
                earliestJobDate.getUTCMonth(),
                earliestJobDate.getUTCDate(),
              ),
              endDay.getTime() - (MAX_GAP_FILL_DAYS - 1) * DAY_MS,
            ),
          )
        : new Date(endDay.getTime() - 29 * DAY_MS)
      : rawStartDay;

  const count = Math.max(
    1,
    Math.min(
      MAX_GAP_FILL_DAYS,
      Math.floor((endDay.getTime() - effectiveStart.getTime()) / DAY_MS) + 1,
    ),
  );

  return Array.from({ length: count }, (_, idx) =>
    formatUtcDay(new Date(effectiveStart.getTime() + idx * DAY_MS)),
  );
};

const extractCustomAgentId = (operationId: string | undefined): string | null => {
  if (!operationId) return null;
  const match = /:agent:([^:]+)$/u.exec(operationId);

  return match?.[1] ?? null;
};

const findNodeOperationId = (job: ExecutionUsageJobRow, nodeId: string): string | undefined => {
  const graphNode = job.prepared.pipeline.graph.nodes.find((item) => item.id === nodeId);
  if (!graphNode || !("operation" in graphNode) || !graphNode.operation) return undefined;

  return graphNode.operation.operationId;
};

type PipelineAccumulator = {
  pipelineId: string;
  pipelineName: string;
  runCount: number;
  succeededRuns: number;
  failedRuns: number;
  totalDurationMs: number;
  timedRuns: number;
  tokens: UsageTokenBreakdown;
};

type RuntimeAccumulator = {
  runtime: string;
  stepCount: number;
  succeededSteps: number;
  failedSteps: number;
  retrySteps: number;
  totalDurationMs: number;
  timedSteps: number;
  tokens: UsageTokenBreakdown;
  models: Set<string>;
};

type AgentAccumulator = {
  id: string;
  kind: "agent" | "runtime";
  name: string;
  runtime: string;
  stepCount: number;
  succeededSteps: number;
  failedSteps: number;
  totalDurationMs: number;
  timedSteps: number;
  tokens: UsageTokenBreakdown;
  models: Set<string>;
};

export const aggregateExecutionUsage = (
  dataset: ExecutionUsageDataset,
  range: UsageDateRange,
  now = new Date(),
): UsageAnalytics => {
  const nowMs = now.getTime();
  const eventsByAttemptKey = new Map<string, ExecutionUsageEventRow[]>();
  for (const event of dataset.usageEvents) {
    const key = event.attemptId
      ? `attempt:${event.attemptId}`
      : `job:${event.jobId}:node:${event.nodeId ?? ""}`;
    const bucket = eventsByAttemptKey.get(key);
    if (bucket) bucket.push(event);
    else eventsByAttemptKey.set(key, [event]);
  }

  const attemptsByJobId = new Map<string, ExecutionUsageAttemptRow[]>();
  for (const attempt of dataset.attempts) {
    const bucket = attemptsByJobId.get(attempt.jobId);
    if (bucket) bucket.push(attempt);
    else attemptsByJobId.set(attempt.jobId, [attempt]);
  }

  const earliestJobDate = dataset.jobs.length > 0 ? dataset.jobs[0]!.createdAt : null;
  const dayKeys = buildDayRange(range.from, range.to, earliestJobDate);
  const dailyMap = new Map<string, UsageDailyBucket>();
  for (const date of dayKeys) {
    dailyMap.set(date, {
      date,
      runCount: 0,
      succeededRuns: 0,
      failedRuns: 0,
      durationMs: 0,
      ...emptyTokens(),
    });
  }

  const pipelineMap = new Map<string, PipelineAccumulator>();
  const runtimeMap = new Map<string, RuntimeAccumulator>();
  const agentMap = new Map<string, AgentAccumulator>();

  const totals = {
    runCount: 0,
    succeededRuns: 0,
    failedRuns: 0,
    activeRuns: 0,
    totalDurationMs: 0,
    timedRuns: 0,
    totalAttempts: 0,
    retryAttempts: 0,
    rawUsageEvents: 0,
    deduplicatedUsageEvents: 0,
    tokens: emptyTokens(),
  };

  for (const job of dataset.jobs) {
    const pipelineId = job.prepared.pipeline.id;
    const pipelineName = job.prepared.pipeline.name || pipelineId;
    const isSucceeded = job.state === "succeeded";
    const isFailed = FAILED_JOB_STATES.has(job.state);
    const isActive = ACTIVE_JOB_STATES.has(job.state);
    const jobDurationMs = computeDurationMs(job.startedAt, job.finishedAt, isActive, nowMs);

    const jobAttempts = attemptsByJobId.get(job.id) ?? [];
    const jobTokensAcc = { tokens: emptyTokens() };

    for (const attempt of jobAttempts) {
      const resolved = job.prepared.resolvedNodes[attempt.nodeId];
      const attemptEvents = eventsByAttemptKey.get(`attempt:${attempt.id}`) ?? [];
      const dedup = deduplicateAttemptUsageEvents(attemptEvents);

      totals.rawUsageEvents += dedup.rawEvents;
      totals.deduplicatedUsageEvents += dedup.deduplicatedEvents;
      jobTokensAcc.tokens = addTokens(jobTokensAcc.tokens, dedup.tokens);

      const isAgentStep = resolved?.executorKind === "agent" || dedup.rawEvents > 0;
      if (!isAgentStep) continue;

      totals.totalAttempts += 1;
      if (attempt.attemptNumber > 1) totals.retryAttempts += 1;

      const attemptDurationMs = computeDurationMs(
        attempt.startedAt,
        attempt.finishedAt,
        attempt.state === "running" || attempt.state === "waiting_for_input",
        nowMs,
      );
      const runtimeName = resolved?.agent ?? "unknown";
      const modelName = dedup.model ?? resolved?.model ?? null;
      const attemptSucceeded = attempt.state === "succeeded";
      const attemptFailed = FAILED_ATTEMPT_STATES.has(attempt.state);

      const runtimeAcc = runtimeMap.get(runtimeName) ?? {
        runtime: runtimeName,
        stepCount: 0,
        succeededSteps: 0,
        failedSteps: 0,
        retrySteps: 0,
        totalDurationMs: 0,
        timedSteps: 0,
        tokens: emptyTokens(),
        models: new Set<string>(),
      };
      runtimeAcc.stepCount += 1;
      if (attemptSucceeded) runtimeAcc.succeededSteps += 1;
      if (attemptFailed) runtimeAcc.failedSteps += 1;
      if (attempt.attemptNumber > 1) runtimeAcc.retrySteps += 1;
      if (attemptDurationMs > 0) {
        runtimeAcc.totalDurationMs += attemptDurationMs;
        runtimeAcc.timedSteps += 1;
      }
      runtimeAcc.tokens = addTokens(runtimeAcc.tokens, dedup.tokens);
      if (modelName) runtimeAcc.models.add(modelName);
      runtimeMap.set(runtimeName, runtimeAcc);

      const operationId = findNodeOperationId(job, attempt.nodeId);
      const customAgentId = extractCustomAgentId(operationId);
      const agentKind: "agent" | "runtime" = customAgentId ? "agent" : "runtime";
      const agentKeyId = customAgentId ?? runtimeName;
      const agentDisplayName = customAgentId
        ? (dataset.agentNamesById[customAgentId] ?? customAgentId)
        : runtimeName;
      const mapKey = `${agentKind}:${agentKeyId}:${runtimeName}`;

      const agentAcc = agentMap.get(mapKey) ?? {
        id: agentKeyId,
        kind: agentKind,
        name: agentDisplayName,
        runtime: runtimeName,
        stepCount: 0,
        succeededSteps: 0,
        failedSteps: 0,
        totalDurationMs: 0,
        timedSteps: 0,
        tokens: emptyTokens(),
        models: new Set<string>(),
      };
      agentAcc.stepCount += 1;
      if (attemptSucceeded) agentAcc.succeededSteps += 1;
      if (attemptFailed) agentAcc.failedSteps += 1;
      if (attemptDurationMs > 0) {
        agentAcc.totalDurationMs += attemptDurationMs;
        agentAcc.timedSteps += 1;
      }
      agentAcc.tokens = addTokens(agentAcc.tokens, dedup.tokens);
      if (modelName) agentAcc.models.add(modelName);
      agentMap.set(mapKey, agentAcc);
    }

    totals.runCount += 1;
    if (isSucceeded) totals.succeededRuns += 1;
    if (isFailed) totals.failedRuns += 1;
    if (isActive) totals.activeRuns += 1;
    if (jobDurationMs > 0) {
      totals.totalDurationMs += jobDurationMs;
      totals.timedRuns += 1;
    }
    totals.tokens = addTokens(totals.tokens, jobTokensAcc.tokens);

    const pipeAcc = pipelineMap.get(pipelineId) ?? {
      pipelineId,
      pipelineName,
      runCount: 0,
      succeededRuns: 0,
      failedRuns: 0,
      totalDurationMs: 0,
      timedRuns: 0,
      tokens: emptyTokens(),
    };
    pipeAcc.pipelineName = pipelineName;
    pipeAcc.runCount += 1;
    if (isSucceeded) pipeAcc.succeededRuns += 1;
    if (isFailed) pipeAcc.failedRuns += 1;
    if (jobDurationMs > 0) {
      pipeAcc.totalDurationMs += jobDurationMs;
      pipeAcc.timedRuns += 1;
    }
    pipeAcc.tokens = addTokens(pipeAcc.tokens, jobTokensAcc.tokens);
    pipelineMap.set(pipelineId, pipeAcc);

    const dayKey = formatUtcDay(job.startedAt ?? job.createdAt);
    const existingDay = dailyMap.get(dayKey) ?? {
      date: dayKey,
      runCount: 0,
      succeededRuns: 0,
      failedRuns: 0,
      durationMs: 0,
      ...emptyTokens(),
    };
    const mergedDayTokens = addTokens(existingDay, jobTokensAcc.tokens);
    dailyMap.set(dayKey, {
      ...existingDay,
      ...mergedDayTokens,
      runCount: existingDay.runCount + 1,
      succeededRuns: existingDay.succeededRuns + (isSucceeded ? 1 : 0),
      failedRuns: existingDay.failedRuns + (isFailed ? 1 : 0),
      durationMs: existingDay.durationMs + jobDurationMs,
    });
  }

  const byPipeline: UsageByPipelineItem[] = [...pipelineMap.values()]
    .map((item) => ({
      pipelineId: item.pipelineId,
      pipelineName: item.pipelineName,
      runCount: item.runCount,
      succeededRuns: item.succeededRuns,
      failedRuns: item.failedRuns,
      totalDurationMs: item.totalDurationMs,
      avgDurationMs: item.timedRuns > 0 ? Math.round(item.totalDurationMs / item.timedRuns) : 0,
      ...item.tokens,
    }))
    .sort(
      (a, b) =>
        b.totalTokens - a.totalTokens ||
        b.totalDurationMs - a.totalDurationMs ||
        b.runCount - a.runCount,
    );

  const byRuntime: UsageByRuntimeItem[] = [...runtimeMap.values()]
    .map((item) => ({
      runtime: item.runtime,
      stepCount: item.stepCount,
      succeededSteps: item.succeededSteps,
      failedSteps: item.failedSteps,
      retrySteps: item.retrySteps,
      totalDurationMs: item.totalDurationMs,
      avgDurationMs: item.timedSteps > 0 ? Math.round(item.totalDurationMs / item.timedSteps) : 0,
      models: [...item.models].sort(),
      ...item.tokens,
    }))
    .sort(
      (a, b) =>
        b.totalTokens - a.totalTokens ||
        b.totalDurationMs - a.totalDurationMs ||
        b.stepCount - a.stepCount,
    );

  const byAgent: UsageByAgentItem[] = [...agentMap.values()]
    .map((item) => ({
      id: item.id,
      kind: item.kind,
      name: item.name,
      runtime: item.runtime,
      stepCount: item.stepCount,
      succeededSteps: item.succeededSteps,
      failedSteps: item.failedSteps,
      totalDurationMs: item.totalDurationMs,
      avgDurationMs: item.timedSteps > 0 ? Math.round(item.totalDurationMs / item.timedSteps) : 0,
      models: [...item.models].sort(),
      ...item.tokens,
    }))
    .sort(
      (a, b) =>
        b.totalTokens - a.totalTokens ||
        b.totalDurationMs - a.totalDurationMs ||
        b.stepCount - a.stepCount,
    );

  const daily = [...dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date));

  const distinctAgents = new Set(byAgent.map((item) => `${item.kind}:${item.id}`));

  return {
    summary: {
      ...totals.tokens,
      runCount: totals.runCount,
      succeededRuns: totals.succeededRuns,
      failedRuns: totals.failedRuns,
      activeRuns: totals.activeRuns,
      totalDurationMs: totals.totalDurationMs,
      avgDurationMs:
        totals.timedRuns > 0 ? Math.round(totals.totalDurationMs / totals.timedRuns) : 0,
      avgTokensPerRun:
        totals.runCount > 0 ? Math.round(totals.tokens.totalTokens / totals.runCount) : 0,
      activeRuntimeCount: byRuntime.length,
      activeAgentCount: distinctAgents.size,
      activePipelineCount: byPipeline.length,
      totalAttempts: totals.totalAttempts,
      retryAttempts: totals.retryAttempts,
      rawUsageEvents: totals.rawUsageEvents,
      deduplicatedUsageEvents: totals.deduplicatedUsageEvents,
    },
    daily,
    byPipeline,
    byRuntime,
    byAgent,
  };
};
