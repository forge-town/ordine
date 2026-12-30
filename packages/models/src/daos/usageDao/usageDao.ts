import { and, asc, desc, eq, gte, inArray, isNotNull, lte, sql } from "drizzle-orm";
import {
  agentRawExportsTable,
  agentsTable,
  executionEventsTable,
  executionJobsTable,
  executionNodeAttemptsTable,
  executionPreparedRunsTable,
  jobsTable,
} from "@repo/db-schema";
import type {
  ExecutionJsonObject,
  ExecutionJobState,
  ExecutionNodeState,
  PreparedRun,
} from "@repo/schemas";
import type { DbExecutor } from "../../types";

export type UsageDateRange = Readonly<{
  from: Date;
  to: Date;
  workspaceId?: string;
}>;

export type ExecutionUsageJobRow = Readonly<{
  id: string;
  workspaceId: string;
  state: ExecutionJobState;
  createdAt: Date;
  startedAt: Date | null;
  finishedAt: Date | null;
  prepared: PreparedRun;
}>;

export type ExecutionUsageAttemptRow = Readonly<{
  id: string;
  jobId: string;
  nodeId: string;
  attemptNumber: number;
  iteration: number;
  state: ExecutionNodeState;
  startedAt: Date | null;
  finishedAt: Date | null;
}>;

export type ExecutionUsageEventRow = Readonly<{
  id: number;
  jobId: string;
  nodeId: string | null;
  attemptId: string | null;
  payload: ExecutionJsonObject;
  createdAt: Date;
}>;

export type ExecutionUsageDataset = Readonly<{
  jobs: ExecutionUsageJobRow[];
  attempts: ExecutionUsageAttemptRow[];
  usageEvents: ExecutionUsageEventRow[];
  agentNamesById: Record<string, string>;
}>;

const VALID_PG_IDENTIFIER = /^[a-zA-Z_][a-zA-Z0-9_]*$/;

const resolveExecutionSchemaOverride = (): string | null => {
  const authoringSchema = process.env.ORDINE_AUTHORING_SCHEMA?.trim();
  if (!authoringSchema) return null;
  const executionSchema = process.env.ORDINE_EXECUTION_SCHEMA?.trim() || "public";
  if (executionSchema === authoringSchema) return null;
  if (!VALID_PG_IDENTIFIER.test(executionSchema)) return null;

  return executionSchema;
};

export class UsageDao {
  constructor(readonly executor: DbExecutor) {}

  private async queryExecutionRows(
    executor: DbExecutor,
    { from, to, workspaceId }: UsageDateRange,
  ): Promise<Omit<ExecutionUsageDataset, "agentNamesById">> {
    const jobFilters = [
      gte(executionJobsTable.createdAt, from),
      lte(executionJobsTable.createdAt, to),
      ...(workspaceId ? [eq(executionJobsTable.workspaceId, workspaceId)] : []),
    ];

    const jobs = await executor
      .select({
        id: executionJobsTable.id,
        workspaceId: executionJobsTable.workspaceId,
        state: executionJobsTable.state,
        createdAt: executionJobsTable.createdAt,
        startedAt: executionJobsTable.startedAt,
        finishedAt: executionJobsTable.finishedAt,
        prepared: executionPreparedRunsTable.prepared,
      })
      .from(executionJobsTable)
      .innerJoin(
        executionPreparedRunsTable,
        eq(executionJobsTable.preparedRunId, executionPreparedRunsTable.id),
      )
      .where(and(...jobFilters))
      .orderBy(asc(executionJobsTable.createdAt));

    if (jobs.length === 0) {
      return { jobs: [], attempts: [], usageEvents: [] };
    }

    const jobIds = jobs.map((job) => job.id);

    const [attempts, usageEvents] = await Promise.all([
      executor
        .select({
          id: executionNodeAttemptsTable.id,
          jobId: executionNodeAttemptsTable.jobId,
          nodeId: executionNodeAttemptsTable.nodeId,
          attemptNumber: executionNodeAttemptsTable.attemptNumber,
          iteration: executionNodeAttemptsTable.iteration,
          state: executionNodeAttemptsTable.state,
          startedAt: executionNodeAttemptsTable.startedAt,
          finishedAt: executionNodeAttemptsTable.finishedAt,
        })
        .from(executionNodeAttemptsTable)
        .where(inArray(executionNodeAttemptsTable.jobId, jobIds)),
      executor
        .select({
          id: executionEventsTable.id,
          jobId: executionEventsTable.jobId,
          nodeId: executionEventsTable.nodeId,
          attemptId: executionEventsTable.attemptId,
          payload: executionEventsTable.payload,
          createdAt: executionEventsTable.createdAt,
        })
        .from(executionEventsTable)
        .where(
          and(
            inArray(executionEventsTable.jobId, jobIds),
            eq(executionEventsTable.type, "runtime_event"),
            sql`${executionEventsTable.payload}->>'type' = 'usage'`,
          ),
        )
        .orderBy(asc(executionEventsTable.id)),
    ]);

    return { jobs, attempts, usageEvents };
  }

  async getExecutionUsageRows(range: UsageDateRange): Promise<ExecutionUsageDataset> {
    const executionSchema = resolveExecutionSchemaOverride();
    const executionData =
      executionSchema && "transaction" in this.executor
        ? await this.executor.transaction(async (tx) => {
            await tx.execute(sql.raw(`SET LOCAL search_path TO "${executionSchema}"`));

            return this.queryExecutionRows(tx, range);
          })
        : await this.queryExecutionRows(this.executor, range);

    if (executionData.jobs.length === 0) {
      return { ...executionData, agentNamesById: {} };
    }

    const agents = await this.executor
      .select({
        id: agentsTable.id,
        name: agentsTable.name,
      })
      .from(agentsTable);

    const agentNamesById: Record<string, string> = {};
    for (const agent of agents) {
      agentNamesById[agent.id] = agent.name;
    }

    return { ...executionData, agentNamesById };
  }

  private async queryExecutionJobSnapshot(executor: DbExecutor, jobId: string) {
    const [job] = await executor
      .select({
        id: executionJobsTable.id,
        workspaceId: executionJobsTable.workspaceId,
        state: executionJobsTable.state,
        createdAt: executionJobsTable.createdAt,
        startedAt: executionJobsTable.startedAt,
        finishedAt: executionJobsTable.finishedAt,
        prepared: executionPreparedRunsTable.prepared,
      })
      .from(executionJobsTable)
      .innerJoin(
        executionPreparedRunsTable,
        eq(executionJobsTable.preparedRunId, executionPreparedRunsTable.id),
      )
      .where(eq(executionJobsTable.id, jobId))
      .limit(1);

    if (!job) return null;

    const [attempts, events] = await Promise.all([
      executor
        .select({
          id: executionNodeAttemptsTable.id,
          jobId: executionNodeAttemptsTable.jobId,
          nodeId: executionNodeAttemptsTable.nodeId,
          attemptNumber: executionNodeAttemptsTable.attemptNumber,
          iteration: executionNodeAttemptsTable.iteration,
          state: executionNodeAttemptsTable.state,
          startedAt: executionNodeAttemptsTable.startedAt,
          finishedAt: executionNodeAttemptsTable.finishedAt,
        })
        .from(executionNodeAttemptsTable)
        .where(eq(executionNodeAttemptsTable.jobId, jobId)),
      executor
        .select({
          id: executionEventsTable.id,
          jobId: executionEventsTable.jobId,
          nodeId: executionEventsTable.nodeId,
          attemptId: executionEventsTable.attemptId,
          type: executionEventsTable.type,
          payload: executionEventsTable.payload,
          createdAt: executionEventsTable.createdAt,
        })
        .from(executionEventsTable)
        .where(eq(executionEventsTable.jobId, jobId))
        .orderBy(asc(executionEventsTable.id))
        .limit(120),
    ]);

    return { job, attempts, events };
  }

  async getExecutionJobSnapshot(jobId: string) {
    const executionSchema = resolveExecutionSchemaOverride();

    return executionSchema && "transaction" in this.executor
      ? this.executor.transaction(async (tx) => {
          await tx.execute(sql.raw(`SET LOCAL search_path TO "${executionSchema}"`));

          return this.queryExecutionJobSnapshot(tx, jobId);
        })
      : this.queryExecutionJobSnapshot(this.executor, jobId);
  }

  async getSummary({ from, to }: UsageDateRange) {
    const rows = await this.executor
      .select({
        totalTokens: sql<number>`coalesce(sum(coalesce(${jobsTable.totalTokens}, 0)), 0)::double precision`,
        runCount: sql<number>`count(*)::int`,
      })
      .from(jobsTable)
      .where(
        and(
          gte(jobsTable.createdAt, from),
          lte(jobsTable.createdAt, to),
          isNotNull(jobsTable.totalTokens),
        ),
      );

    return rows[0]!;
  }

  async getDailyTokenSeries({ from, to }: UsageDateRange) {
    const day = sql`date_trunc('day', ${jobsTable.createdAt})`;

    return this.executor
      .select({
        date: sql<string>`to_char(${day}, 'YYYY-MM-DD')`,
        tokens: sql<number>`coalesce(sum(coalesce(${jobsTable.totalTokens}, 0)), 0)::double precision`,
      })
      .from(jobsTable)
      .where(
        and(
          gte(jobsTable.createdAt, from),
          lte(jobsTable.createdAt, to),
          isNotNull(jobsTable.totalTokens),
        ),
      )
      .groupBy(day)
      .orderBy(day);
  }

  async getByPipeline({ from, to }: UsageDateRange) {
    const totalTokens = sql<number>`coalesce(sum(coalesce(${jobsTable.totalTokens}, 0)), 0)::double precision`;

    return this.executor
      .select({
        pipelineId: jobsTable.pipelineId,
        totalTokens,
        runCount: sql<number>`count(*)::int`,
      })
      .from(jobsTable)
      .where(
        and(
          gte(jobsTable.createdAt, from),
          lte(jobsTable.createdAt, to),
          isNotNull(jobsTable.totalTokens),
        ),
      )
      .groupBy(jobsTable.pipelineId)
      .orderBy(desc(totalTokens));
  }

  async getByAgent({ from, to }: UsageDateRange) {
    const tokens = sql<number>`coalesce(sum(
      coalesce(${agentRawExportsTable.tokenInput}, 0)
      + coalesce(${agentRawExportsTable.tokenOutput}, 0)
    ), 0)::double precision`;

    return this.executor
      .select({
        agentRuntime: agentRawExportsTable.agentRuntime,
        agentId: agentRawExportsTable.agentId,
        modelId: agentRawExportsTable.modelId,
        tokens,
        runCount: sql<number>`count(*)::int`,
      })
      .from(agentRawExportsTable)
      .where(
        and(gte(agentRawExportsTable.createdAt, from), lte(agentRawExportsTable.createdAt, to)),
      )
      .groupBy(
        agentRawExportsTable.agentRuntime,
        agentRawExportsTable.agentId,
        agentRawExportsTable.modelId,
      )
      .orderBy(desc(tokens));
  }
}

export const createUsageDao = (executor: DbExecutor) => new UsageDao(executor);
