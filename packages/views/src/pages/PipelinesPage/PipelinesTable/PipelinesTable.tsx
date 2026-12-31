import { useEffect, useMemo, useState, type MouseEvent } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useDelete } from "@refinedev/core";
import {
  ArrowDown,
  ArrowUp,
  ArrowUpDown,
  CalendarClock,
  Clock,
  ExternalLink,
  Loader2,
  Play,
  Trash2,
  Webhook,
  Workflow,
} from "lucide-react";
import { useTranslation } from "react-i18next";
import type { PipelineData } from "@repo/schemas";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { surfaceCardVariants } from "@repo/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@repo/ui/table";
import { TablePagination } from "../../../components/TablePagination";
import { cn } from "@repo/ui/lib/utils";
import { ResourceName } from "../../../constants";
import { StatusPill } from "../../../components/primitives";
import type { PipelineMetrics } from "../pipelineMetrics";

export interface PipelinesTableProps {
  metricsByPipeline: ReadonlyMap<string, PipelineMetrics>;
  onPlay: (pipeline: PipelineData) => void;
  onSchedule?: (pipelineId: string) => void;
  pipelines: readonly PipelineData[];
  playingPipelineId: string | null;
}

type SortDirection = "asc" | "desc";
type SortKey = "avgDuration" | "name" | "runs" | "updatedAt";

const formatDuration = (durationMs: number | null): string => {
  if (durationMs === null) return "—";
  if (durationMs < 1000) return `${durationMs}ms`;
  if (durationMs < 60_000) return `${Math.round(durationMs / 1000)}s`;

  return `${Math.round(durationMs / 60_000)}m`;
};

const formatRelativeTime = (value: Date | string, language: string): string => {
  const updatedAt = value instanceof Date ? value : new Date(value);
  const diffMinutes = Math.round((updatedAt.getTime() - Date.now()) / 60_000);
  const absMinutes = Math.abs(diffMinutes);
  const formatter = new Intl.RelativeTimeFormat(language, { numeric: "auto" });

  if (absMinutes < 60) return formatter.format(diffMinutes, "minute");
  const diffHours = Math.round(diffMinutes / 60);
  if (Math.abs(diffHours) < 24) return formatter.format(diffHours, "hour");

  return formatter.format(Math.round(diffHours / 24), "day");
};

const getTriggerKind = (pipeline: PipelineData): "http" | "schedule" | null => {
  const startNode = pipeline.nodes.find((node) => node.data.nodeType === "start");
  if (!startNode || startNode.data.nodeType !== "start") return null;
  if (startNode.data.triggerType === "http") return "http";
  if (startNode.data.triggerType === "schedule") return "schedule";

  return null;
};

const handleActionStopPropagation = (event: MouseEvent<HTMLElement>) => {
  event.stopPropagation();
};

export const PipelinesTable = ({
  metricsByPipeline,
  onPlay,
  onSchedule,
  pipelines,
  playingPipelineId,
}: PipelinesTableProps) => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { mutate: deletePipeline } = useDelete();
  const [sortKey, setSortKey] = useState<SortKey>("updatedAt");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(20);

  const handleSort = (key: SortKey) => {
    setPage(0);
    if (sortKey === key) {
      setSortDirection((current) => (current === "asc" ? "desc" : "asc"));

      return;
    }
    setSortKey(key);
    setSortDirection(key === "name" ? "asc" : "desc");
  };

  const sortedPipelines = useMemo(() => {
    const direction = sortDirection === "asc" ? 1 : -1;

    return [...pipelines].sort((left, right) => {
      const leftMetrics = metricsByPipeline.get(left.id);
      const rightMetrics = metricsByPipeline.get(right.id);
      if (sortKey === "name") return left.name.localeCompare(right.name) * direction;
      if (sortKey === "runs")
        return ((leftMetrics?.totalRuns ?? 0) - (rightMetrics?.totalRuns ?? 0)) * direction;
      if (sortKey === "avgDuration")
        return (
          ((leftMetrics?.avgDurationMs ?? -1) - (rightMetrics?.avgDurationMs ?? -1)) * direction
        );

      const leftTs = new Date(left.updatedAt).getTime();
      const rightTs = new Date(right.updatedAt).getTime();

      return (leftTs - rightTs) * direction;
    });
  }, [metricsByPipeline, pipelines, sortDirection, sortKey]);

  const pageCount = Math.max(1, Math.ceil(sortedPipelines.length / pageSize));
  useEffect(() => {
    setPage((current) => Math.min(current, pageCount - 1));
  }, [pageCount]);

  const visiblePipelines = useMemo(
    () => sortedPipelines.slice(page * pageSize, (page + 1) * pageSize),
    [page, pageSize, sortedPipelines],
  );

  const handlePageChange = (nextPage: number) => setPage(nextPage);
  const handlePageSizeChange = (nextPageSize: number) => {
    setPageSize(nextPageSize);
    setPage(0);
  };

  const handleRowOpen = (pipelineId: string) => {
    void navigate({ to: "/canvas", search: { id: pipelineId } });
  };

  const handlePlayClick = (event: MouseEvent<HTMLButtonElement>, pipeline: PipelineData) => {
    event.stopPropagation();
    onPlay(pipeline);
  };

  const handleScheduleClick = (event: MouseEvent<HTMLButtonElement>, pipelineId: string) => {
    event.stopPropagation();
    onSchedule?.(pipelineId);
  };

  const handleDeleteClick = (event: MouseEvent<HTMLButtonElement>, pipelineId: string) => {
    event.stopPropagation();
    deletePipeline({ resource: ResourceName.pipelines, id: pipelineId });
  };

  const renderSortButton = (key: SortKey, label: string, align: "left" | "right" = "left") => {
    const active = sortKey === key;
    const SortIcon = active ? (sortDirection === "asc" ? ArrowUp : ArrowDown) : ArrowUpDown;

    return (
      <Button
        unstyled
        className={cn(
          "inline-flex items-center gap-1 whitespace-nowrap text-[11px] font-medium text-muted-foreground transition-colors hover:text-foreground",
          align === "right" && "ml-auto justify-end",
          active && "text-foreground",
        )}
        type="button"
        onClick={() => handleSort(key)}
      >
        <span>{label}</span>
        <SortIcon className="size-3 shrink-0" />
      </Button>
    );
  };

  return (
    <div className={cn(surfaceCardVariants(), "overflow-hidden")} data-testid="pipelines-table">
      <Table>
        <TableHeader>
          <TableRow className="bg-surface-2/40 hover:bg-surface-2/40">
            <TableHead className="w-full min-w-[220px] px-3 pl-4">
              {renderSortButton("name", t("pipelines.title", { defaultValue: "流水线" }))}
            </TableHead>
            <TableHead className="whitespace-nowrap px-3">
              <span className="text-[11px] font-medium text-muted-foreground">状态</span>
            </TableHead>
            <TableHead className="whitespace-nowrap px-3 text-right">
              <span className="text-[11px] font-medium text-muted-foreground">节点</span>
            </TableHead>
            <TableHead className="whitespace-nowrap px-3 text-right">
              {renderSortButton(
                "runs",
                t("pipelines.stats.runs", { defaultValue: "运行次数" }),
                "right",
              )}
            </TableHead>
            <TableHead className="whitespace-nowrap px-3 text-right">
              {renderSortButton(
                "avgDuration",
                t("pipelines.stats.avgDuration", { defaultValue: "平均耗时" }),
                "right",
              )}
            </TableHead>
            <TableHead className="whitespace-nowrap px-3 text-right">
              {renderSortButton("updatedAt", "最近更新", "right")}
            </TableHead>
            <TableHead className="whitespace-nowrap px-3 pr-4 text-right">
              <span className="text-[11px] font-medium text-muted-foreground">操作</span>
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody>
          {visiblePipelines.map((pipeline) => {
            const metrics = metricsByPipeline.get(pipeline.id);
            const isPlaying = playingPipelineId === pipeline.id;
            const triggerKind = getTriggerKind(pipeline);

            return (
              <TableRow
                key={pipeline.id}
                className="group cursor-pointer"
                data-testid={`pipeline-table-row-${pipeline.id}`}
                onClick={() => handleRowOpen(pipeline.id)}
              >
                <TableCell className="max-w-0 px-3 pl-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-foreground transition-colors group-hover:border-primary/40 group-hover:text-primary">
                      <Workflow className="size-3.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <span className="truncate text-[13px] font-medium text-foreground transition-colors group-hover:text-primary">
                          {pipeline.name}
                        </span>
                        {triggerKind === "http" ? (
                          <Badge
                            className="h-4 gap-0.5 px-1.5 font-mono text-[9.5px]"
                            variant="secondary"
                          >
                            <Webhook className="size-2.5" />
                            HTTP
                          </Badge>
                        ) : triggerKind === "schedule" ? (
                          <Badge
                            className="h-4 gap-0.5 px-1.5 font-mono text-[9.5px]"
                            variant="secondary"
                          >
                            <Clock className="size-2.5" />
                            Cron
                          </Badge>
                        ) : null}
                      </div>
                      {pipeline.description ? (
                        <p className="mt-0.5 truncate text-[11.5px] text-muted-foreground">
                          {pipeline.description}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </TableCell>
                <TableCell className="whitespace-nowrap px-3">
                  {pipeline.status ? (
                    <StatusPill
                      label={t(`pipelines.status.${pipeline.status}`)}
                      status={pipeline.status}
                    />
                  ) : (
                    <span className="text-xs text-muted-foreground">—</span>
                  )}
                </TableCell>
                <TableCell className="whitespace-nowrap px-3 text-right font-mono text-xs tabular-nums text-muted-foreground">
                  {pipeline.nodes.length}
                </TableCell>
                <TableCell className="whitespace-nowrap px-3 text-right font-mono text-xs tabular-nums text-foreground">
                  {metrics?.totalRuns ?? 0}
                </TableCell>
                <TableCell className="whitespace-nowrap px-3 text-right font-mono text-xs tabular-nums text-muted-foreground">
                  {formatDuration(metrics?.avgDurationMs ?? null)}
                </TableCell>
                <TableCell className="whitespace-nowrap px-3 text-right text-xs text-muted-foreground">
                  {formatRelativeTime(pipeline.updatedAt, i18n.language)}
                </TableCell>
                <TableCell className="whitespace-nowrap px-3 pr-4">
                  <div className="flex items-center justify-end gap-1">
                    <Button
                      aria-label={t("pipelines.runPipeline", {
                        name: pipeline.name,
                        defaultValue: `运行 ${pipeline.name}`,
                      })}
                      className="h-7 gap-1 rounded-md px-2 text-xs font-medium"
                      data-testid={`pipeline-table-play-${pipeline.id}`}
                      disabled={Boolean(playingPipelineId)}
                      size="sm"
                      type="button"
                      variant="default"
                      onClick={(event) => handlePlayClick(event, pipeline)}
                    >
                      {isPlaying ? (
                        <Loader2 className="size-3 animate-spin motion-reduce:animate-none" />
                      ) : (
                        <Play className="size-3 fill-current" />
                      )}
                      <span>{isPlaying ? "启动中" : "运行"}</span>
                    </Button>
                    {onSchedule ? (
                      <Button
                        aria-label={t("pipelines.schedulePipeline", { name: pipeline.name })}
                        className="size-7 text-muted-foreground"
                        size="icon-sm"
                        type="button"
                        variant="ghost"
                        onClick={(event) => handleScheduleClick(event, pipeline.id)}
                      >
                        <CalendarClock className="size-3.5" />
                      </Button>
                    ) : null}
                    <Button
                      aria-label={t("pipelines.viewDetails", { name: pipeline.name })}
                      className="size-7 text-muted-foreground"
                      nativeButton={false}
                      render={
                        <Link
                          params={{ pipelineId: pipeline.id }}
                          to="/pipelines/$pipelineId"
                          onClick={handleActionStopPropagation}
                        />
                      }
                      size="icon-sm"
                      variant="ghost"
                    >
                      <ExternalLink className="size-3.5" />
                    </Button>
                    <Button
                      aria-label={t("pipelines.deletePipeline", { name: pipeline.name })}
                      className="size-7 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                      size="icon-sm"
                      type="button"
                      variant="ghost"
                      onClick={(event) => handleDeleteClick(event, pipeline.id)}
                    >
                      <Trash2 className="size-3.5" />
                    </Button>
                  </div>
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
      <TablePagination
        page={page}
        pageSize={pageSize}
        totalItems={sortedPipelines.length}
        onPageChange={handlePageChange}
        onPageSizeChange={handlePageSizeChange}
      />
    </div>
  );
};
