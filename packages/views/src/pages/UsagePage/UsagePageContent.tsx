import { useMemo, useState } from "react";
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from "recharts";
import { Bot, Calendar, Clock, Gauge, Info, RefreshCw, Sparkles } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCustom, useList } from "@refinedev/core";
import type { PipelineData, UsageAnalytics } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ui/dropdown-menu";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/tabs";
import { cn } from "@repo/ui/lib/utils";
import { ResourceName } from "../../constants";
import { useWorkspaceFilters, useWorkspaceId } from "../../hooks/useWorkspace";
import { PageHeader } from "../../components/PageHeader";
import { PageLoadingState } from "../../components/PageLoadingState";
import { Stat } from "../../components/primitives";
import { getRuntimeDisplayMeta } from "../AgentsPage/AgentFormDialog/runtimeDisplayMeta";
import { RuntimeIcon } from "../RuntimesPage/RuntimeIcon";

const RANGE_OPTIONS = ["today", "week", "month", "quarter", "all"] as const;
type UsageRange = (typeof RANGE_OPTIONS)[number];
type ChartMetric = "tokens" | "duration" | "runs";
type AgentViewMode = "runtime" | "agent";

const EMPTY_ANALYTICS: UsageAnalytics = {
  summary: {
    totalTokens: 0,
    inputTokens: 0,
    cachedInputTokens: 0,
    billableInputTokens: 0,
    outputTokens: 0,
    runCount: 0,
    succeededRuns: 0,
    failedRuns: 0,
    activeRuns: 0,
    totalDurationMs: 0,
    avgDurationMs: 0,
    avgTokensPerRun: 0,
    activeRuntimeCount: 0,
    activeAgentCount: 0,
    activePipelineCount: 0,
    totalAttempts: 0,
    retryAttempts: 0,
    rawUsageEvents: 0,
    deduplicatedUsageEvents: 0,
  },
  daily: [],
  byPipeline: [],
  byRuntime: [],
  byAgent: [],
};

const getStartOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate());

const getRangeDates = (range: UsageRange, anchorMs: number) => {
  const to = new Date(anchorMs);
  const today = getStartOfDay(to);
  if (range === "today") return { from: today.toISOString(), to: to.toISOString() };
  if (range === "week") {
    const day = today.getDay();
    const offset = day === 0 ? 6 : day - 1;
    const start = new Date(today.getFullYear(), today.getMonth(), today.getDate() - offset);

    return { from: start.toISOString(), to: to.toISOString() };
  }
  if (range === "month") {
    return {
      from: new Date(today.getFullYear(), today.getMonth(), 1).toISOString(),
      to: to.toISOString(),
    };
  }
  if (range === "quarter") {
    const quarterStartMonth = Math.floor(today.getMonth() / 3) * 3;

    return {
      from: new Date(today.getFullYear(), quarterStartMonth, 1).toISOString(),
      to: to.toISOString(),
    };
  }

  return { from: new Date(2000, 0, 1).toISOString(), to: to.toISOString() };
};

const formatTokens = (value: number) => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1)}k`;

  return String(Math.round(value));
};

const formatDuration = (ms: number) => {
  if (!Number.isFinite(ms) || ms <= 0) return "0s";
  const totalSeconds = Math.round(ms / 1000);
  if (totalSeconds < 60) return `${totalSeconds}s`;
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return minutes > 0 ? `${hours}h ${minutes}m` : `${hours}h`;

  return seconds > 0 ? `${minutes}m ${seconds}s` : `${minutes}m`;
};

const formatPercent = (part: number, total: number) =>
  total > 0 ? Math.round((part / total) * 100) : 0;

const parseAnalytics = (raw: unknown): UsageAnalytics => {
  if (raw && typeof raw === "object") {
    const record = raw as Record<string, unknown>;
    const candidate =
      "data" in record && record.data && typeof record.data === "object"
        ? (record.data as Record<string, unknown>)
        : record;
    if ("summary" in candidate && candidate.summary && typeof candidate.summary === "object") {
      return candidate as unknown as UsageAnalytics;
    }
  }

  return EMPTY_ANALYTICS;
};

const formatShortDate = (isoDate: string) =>
  isoDate.length >= 10 ? isoDate.slice(5, 10) : isoDate;

export const UsagePageContent = () => {
  const { t } = useTranslation();
  const workspaceId = useWorkspaceId();
  const [range, setRange] = useState<UsageRange>("month");
  const [anchorMs, setAnchorMs] = useState(() => Date.now());
  const [selectedMetric, setSelectedMetric] = useState<ChartMetric | null>(null);
  const [agentViewMode, setAgentViewMode] = useState<AgentViewMode>("runtime");

  const queryPayload = useMemo(
    () => ({
      ...getRangeDates(range, anchorMs),
      ...(workspaceId ? { workspaceId } : {}),
    }),
    [anchorMs, range, workspaceId],
  );

  const { result: pipelinesResult } = useList<PipelineData>({
    filters: useWorkspaceFilters(),
    resource: ResourceName.pipelines,
  });

  const { result: analyticsResult, query: analyticsQuery } = useCustom<UsageAnalytics>({
    url: "usage/analytics",
    method: "get",
    config: { payload: queryPayload },
    queryOptions: { retry: false },
  });

  const analytics = parseAnalytics(analyticsResult.data);
  const { summary, daily, byPipeline, byRuntime, byAgent } = analytics;
  const pipelineNameById = new Map(
    pipelinesResult.data.map((pipeline) => [pipeline.id, pipeline.name]),
  );

  const activeMetric: ChartMetric =
    selectedMetric ?? (summary.totalTokens > 0 ? "tokens" : "duration");

  const chartData = useMemo(
    () =>
      daily.map((bucket) => ({
        date: formatShortDate(bucket.date),
        fullDate: bucket.date,
        value:
          activeMetric === "tokens"
            ? bucket.totalTokens
            : activeMetric === "duration"
              ? Math.round(bucket.durationMs / 1000)
              : bucket.runCount,
        durationMs: bucket.durationMs,
        totalTokens: bucket.totalTokens,
        runCount: bucket.runCount,
      })),
    [activeMetric, daily],
  );

  const peakValue = Math.max(0, ...chartData.map((item) => item.value));
  const peakLabel =
    activeMetric === "tokens"
      ? `${formatTokens(peakValue)} tok`
      : activeMetric === "duration"
        ? formatDuration(peakValue * 1000)
        : `${peakValue} 次`;

  const finishedRuns = summary.succeededRuns + summary.failedRuns;
  const successRate = formatPercent(summary.succeededRuns, finishedRuns);
  const cacheHitRate = formatPercent(summary.cachedInputTokens, summary.inputTokens);

  const useDurationRank = activeMetric === "duration" || summary.totalTokens === 0;
  const sortedPipelines = useMemo(
    () =>
      [...byPipeline].sort((a, b) =>
        useDurationRank
          ? b.totalDurationMs - a.totalDurationMs || b.runCount - a.runCount
          : b.totalTokens - a.totalTokens || b.totalDurationMs - a.totalDurationMs,
      ),
    [byPipeline, useDurationRank],
  );
  const maxPipelineMetric = Math.max(
    0,
    ...sortedPipelines.map((row) => (useDurationRank ? row.totalDurationMs : row.totalTokens)),
  );

  const sortedRuntimes = useMemo(
    () =>
      [...byRuntime].sort((a, b) =>
        useDurationRank
          ? b.totalDurationMs - a.totalDurationMs || b.stepCount - a.stepCount
          : b.totalTokens - a.totalTokens || b.totalDurationMs - a.totalDurationMs,
      ),
    [byRuntime, useDurationRank],
  );
  const maxRuntimeMetric = Math.max(
    0,
    ...sortedRuntimes.map((row) => (useDurationRank ? row.totalDurationMs : row.totalTokens)),
  );

  const sortedAgents = useMemo(
    () =>
      [...byAgent].sort((a, b) =>
        useDurationRank
          ? b.totalDurationMs - a.totalDurationMs || b.stepCount - a.stepCount
          : b.totalTokens - a.totalTokens || b.totalDurationMs - a.totalDurationMs,
      ),
    [byAgent, useDurationRank],
  );
  const maxAgentMetric = Math.max(
    0,
    ...sortedAgents.map((row) => (useDurationRank ? row.totalDurationMs : row.totalTokens)),
  );

  const handleRangeItemClick = (nextRange: UsageRange) => () => {
    setRange(nextRange);
    setAnchorMs(Date.now());
  };
  const handleRefresh = () => {
    setAnchorMs(Date.now());
    void analyticsQuery.refetch();
  };
  const handleMetricChange = (next: string | null) => {
    if (next === "duration" || next === "tokens" || next === "runs") {
      setSelectedMetric(next);
    }
  };
  const handleAgentViewChange = (next: string | null) => {
    if (next === "runtime" || next === "agent") {
      setAgentViewMode(next);
    }
  };

  const headerActions = (
    <div className="flex items-center gap-1.5">
      <Button
        aria-label="刷新用量"
        className="size-8"
        disabled={analyticsQuery.isFetching}
        size="icon-sm"
        type="button"
        variant="ghost"
        onClick={handleRefresh}
      >
        <RefreshCw className={cn("size-3.5", analyticsQuery.isFetching && "animate-spin")} />
      </Button>
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button className="gap-1.5" size="sm" variant="outline" />}>
          <Calendar className="size-3.5" />
          {t(`usage.ranges.${range}`)}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-40">
          {RANGE_OPTIONS.map((option) => (
            <DropdownMenuItem key={option} onClick={handleRangeItemClick(option)}>
              {t(`usage.ranges.${option}`)}
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );

  if (analyticsQuery.isLoading) {
    return (
      <div className="flex h-full flex-col overflow-hidden">
        <PageHeader
          actions={headerActions}
          icon={<Gauge className="size-[18px] text-muted-foreground" />}
          sub="基于真实执行记录，按工作区统计运行次数、耗时与去重后的 Token 消耗。"
          title={t("usage.title")}
        />
        <PageLoadingState variant="usage" />
      </div>
    );
  }

  const hasAnyData = summary.runCount > 0;

  return (
    <div className="flex h-full flex-col overflow-hidden">
      <PageHeader
        actions={headerActions}
        icon={<Gauge className="size-[18px] text-muted-foreground" />}
        sub="基于真实执行记录，按工作区统计运行次数、耗时与去重后的 Token 消耗。"
        title={t("usage.title")}
      />

      <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-8 pt-2 sm:px-7">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
          <Stat
            label="运行次数"
            secondary={
              finishedRuns > 0
                ? `成功率 ${successRate}% · ${summary.activePipelineCount} 条流水线`
                : `${summary.activePipelineCount} 条流水线`
            }
            tone={finishedRuns > 0 && successRate >= 80 ? "success" : "default"}
            value={summary.runCount}
          />
          <Stat
            label="总运行时间"
            secondary={`平均单次 ${formatDuration(summary.avgDurationMs)}`}
            value={formatDuration(summary.totalDurationMs)}
          />
          <Stat
            label="去重 Token"
            secondary={
              summary.totalTokens > 0
                ? `输入 ${formatTokens(summary.inputTokens)}${cacheHitRate > 0 ? `（缓存 ${cacheHitRate}%）` : ""} · 输出 ${formatTokens(summary.outputTokens)}`
                : "当前运行未上报 Token"
            }
            value={formatTokens(summary.totalTokens)}
          />
          <Stat
            label="活跃运行时 / 智能体"
            secondary={
              summary.retryAttempts > 0
                ? `${summary.activeRuntimeCount} 运行时 · ${summary.totalAttempts} 步（含 ${summary.retryAttempts} 次重试）`
                : `${summary.activeRuntimeCount} 运行时 · ${summary.totalAttempts} 步执行`
            }
            tone={summary.activeRuntimeCount > 0 ? "success" : "default"}
            value={summary.activeAgentCount}
          />
        </div>

        <Card className="p-5" variant="surface">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <Tabs value={activeMetric} onValueChange={handleMetricChange}>
              <TabsList>
                {(
                  [
                    { id: "duration", label: "运行时间", icon: Clock },
                    { id: "tokens", label: "Token", icon: Sparkles },
                    { id: "runs", label: "运行次数", icon: Gauge },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <TabsTrigger key={id} data-testid={`usage-metric-${id}`} value={id}>
                    <Icon className="size-3" />
                    {label}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>

            <div className="flex items-center gap-3 text-[11px] tabular-nums text-muted-foreground">
              <span>峰值 {peakLabel}</span>
            </div>
          </div>

          {!hasAnyData || chartData.length === 0 ? (
            <div className="grid h-[180px] place-items-center rounded-lg bg-surface-2/60 text-[12.5px] text-muted-foreground">
              {t("usage.empty")}
            </div>
          ) : (
            <div className="h-[196px]">
              <ResponsiveContainer height="100%" width="100%">
                <BarChart data={chartData}>
                  <XAxis
                    axisLine={false}
                    dataKey="date"
                    minTickGap={24}
                    tick={{ fontSize: 10, fill: "var(--muted-foreground)" }}
                    tickLine={false}
                  />
                  <Tooltip
                    cursor={{ fill: "var(--accent)" }}
                    formatter={(value) => {
                      const numeric = Number(value);
                      if (activeMetric === "tokens")
                        return [`${formatTokens(numeric)} tok`, "Token"];
                      if (activeMetric === "duration") {
                        return [formatDuration(numeric * 1000), "运行时间"];
                      }

                      return [`${numeric} 次`, "运行次数"];
                    }}
                  />
                  <Bar
                    dataKey="value"
                    fill="var(--foreground)"
                    maxBarSize={36}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Card>

        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          <Card className="p-5" variant="surface">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="text-[13px] font-semibold">按流水线</div>
              <span className="text-[11px] text-muted-foreground">
                {useDurationRank ? "按耗时排序" : "按去重 Token 排序"}
              </span>
            </div>
            {sortedPipelines.length === 0 ? (
              <div className="rounded-lg bg-surface-2/60 p-4 text-[12.5px] text-muted-foreground">
                {t("usage.empty")}
              </div>
            ) : (
              <div className="space-y-3" data-testid="usage-by-pipeline">
                {sortedPipelines.slice(0, 8).map((row, index) => {
                  const name = pipelineNameById.get(row.pipelineId) ?? row.pipelineName;
                  const metricValue = useDurationRank ? row.totalDurationMs : row.totalTokens;
                  const percent = formatPercent(metricValue, maxPipelineMetric);
                  const pipeFinished = row.succeededRuns + row.failedRuns;
                  const pipeRate = formatPercent(row.succeededRuns, pipeFinished);

                  return (
                    <div key={row.pipelineId} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="min-w-0 truncate font-medium text-foreground">{name}</span>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-foreground">
                          {useDurationRank
                            ? formatDuration(row.totalDurationMs)
                            : `${formatTokens(row.totalTokens)} tok`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            index === 0 ? "bg-foreground" : "bg-foreground/55",
                          )}
                          style={{ width: `${Math.max(percent, metricValue > 0 ? 3 : 0)}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] tabular-nums text-muted-foreground">
                        <span>{row.runCount} 次运行</span>
                        {pipeFinished > 0 && <span>成功率 {pipeRate}%</span>}
                        <span>均耗时 {formatDuration(row.avgDurationMs)}</span>
                        {row.totalTokens > 0 && (
                          <span>
                            {formatTokens(row.totalTokens)} tok
                            {row.cachedInputTokens > 0
                              ? `（缓存 ${formatPercent(row.cachedInputTokens, row.inputTokens)}%）`
                              : ""}
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>

          <Card className="flex flex-col p-5" variant="surface">
            <div className="mb-3 flex items-center justify-between gap-2">
              <div className="text-[13px] font-semibold">
                {agentViewMode === "runtime" ? "按运行时" : "按智能体"}
              </div>
              <Tabs value={agentViewMode} onValueChange={handleAgentViewChange}>
                <TabsList>
                  <TabsTrigger
                    className="h-6 px-2 text-[11px]"
                    data-testid="usage-view-runtime"
                    value="runtime"
                  >
                    运行时
                  </TabsTrigger>
                  <TabsTrigger
                    className="h-6 px-2 text-[11px]"
                    data-testid="usage-view-agent"
                    value="agent"
                  >
                    智能体
                  </TabsTrigger>
                </TabsList>
              </Tabs>
            </div>

            {agentViewMode === "runtime" ? (
              sortedRuntimes.length === 0 ? (
                <div className="rounded-lg bg-surface-2/60 p-4 text-[12.5px] text-muted-foreground">
                  {t("usage.empty")}
                </div>
              ) : (
                <div className="space-y-3" data-testid="usage-by-runtime">
                  {sortedRuntimes.slice(0, 8).map((row, index) => {
                    const meta = getRuntimeDisplayMeta(row.runtime);
                    const metricValue = useDurationRank ? row.totalDurationMs : row.totalTokens;
                    const percent = formatPercent(metricValue, maxRuntimeMetric);

                    return (
                      <div key={row.runtime} className="space-y-1.5">
                        <div className="flex items-center justify-between gap-2 text-xs">
                          <span className="flex min-w-0 items-center gap-2">
                            <RuntimeIcon
                              ariaHidden
                              className="size-4 shrink-0"
                              type={row.runtime}
                            />
                            <span className="truncate font-medium text-foreground">
                              {meta.label}
                            </span>
                            {row.models.length > 0 && (
                              <span className="hidden truncate rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground sm:inline">
                                {row.models[0]}
                                {row.models.length > 1 ? ` +${row.models.length - 1}` : ""}
                              </span>
                            )}
                          </span>
                          <span className="shrink-0 font-mono text-[11px] tabular-nums text-foreground">
                            {useDurationRank
                              ? formatDuration(row.totalDurationMs)
                              : `${formatTokens(row.totalTokens)} tok`}
                          </span>
                        </div>
                        <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                          <div
                            className={cn(
                              "h-full rounded-full transition-all",
                              index === 0 ? "bg-foreground" : "bg-foreground/55",
                            )}
                            style={{ width: `${Math.max(percent, metricValue > 0 ? 3 : 0)}%` }}
                          />
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] tabular-nums text-muted-foreground">
                          <span>{row.stepCount} 步</span>
                          <span>总耗时 {formatDuration(row.totalDurationMs)}</span>
                          <span>均耗时 {formatDuration(row.avgDurationMs)}</span>
                          {row.totalTokens > 0 && <span>{formatTokens(row.totalTokens)} tok</span>}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )
            ) : sortedAgents.length === 0 ? (
              <div className="rounded-lg bg-surface-2/60 p-4 text-[12.5px] text-muted-foreground">
                {t("usage.empty")}
              </div>
            ) : (
              <div className="space-y-3" data-testid="usage-by-agent">
                {sortedAgents.slice(0, 8).map((row, index) => {
                  const runtimeMeta = getRuntimeDisplayMeta(row.runtime);
                  const metricValue = useDurationRank ? row.totalDurationMs : row.totalTokens;
                  const percent = formatPercent(metricValue, maxAgentMetric);
                  const displayName = row.kind === "agent" ? row.name : runtimeMeta.label;

                  return (
                    <div key={`${row.kind}-${row.id}-${row.runtime}`} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <span className="flex min-w-0 items-center gap-1.5">
                          {row.kind === "agent" ? (
                            <Bot className="size-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
                          ) : (
                            <RuntimeIcon
                              ariaHidden
                              className="size-4 shrink-0"
                              type={row.runtime}
                            />
                          )}
                          <span className="truncate font-medium text-foreground">
                            {displayName}
                          </span>
                          {row.kind === "agent" && (
                            <span className="inline-flex shrink-0 items-center gap-1 rounded bg-surface-2 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                              <RuntimeIcon
                                ariaHidden
                                className="size-3 shrink-0"
                                type={row.runtime}
                              />
                              <span>{runtimeMeta.label}</span>
                            </span>
                          )}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-foreground">
                          {useDurationRank
                            ? formatDuration(row.totalDurationMs)
                            : `${formatTokens(row.totalTokens)} tok`}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
                        <div
                          className={cn(
                            "h-full rounded-full transition-all",
                            index === 0 ? "bg-foreground" : "bg-foreground/55",
                          )}
                          style={{ width: `${Math.max(percent, metricValue > 0 ? 3 : 0)}%` }}
                        />
                      </div>
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] tabular-nums text-muted-foreground">
                        <span>{row.stepCount} 步</span>
                        <span>总耗时 {formatDuration(row.totalDurationMs)}</span>
                        <span>均耗时 {formatDuration(row.avgDurationMs)}</span>
                        {row.totalTokens > 0 && <span>{formatTokens(row.totalTokens)} tok</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="mt-auto pt-4">
              <div className="rounded-lg bg-surface-2 p-3 text-[11.5px] leading-relaxed text-muted-foreground">
                <Info className="mr-1 inline size-3 text-foreground/70" />
                数据来源于当前工作区的真实执行记录，已按步骤尝试（attempt）对 Token 事件去重
                {summary.deduplicatedUsageEvents > 0
                  ? `（本周期过滤 ${summary.deduplicatedUsageEvents} 条重复上报）`
                  : ""}
                ；未上报 Token 的运行时仍会完整统计运行次数与耗时。
              </div>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
};
