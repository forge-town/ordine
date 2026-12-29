import {
  AppWindow,
  CalendarClock,
  Clock,
  ExternalLink,
  GitBranch,
  Loader2,
  Play,
  Trash2,
} from "lucide-react";
import { Link, useNavigate } from "@tanstack/react-router";
import { useDelete } from "@refinedev/core";
import { useTranslation } from "react-i18next";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
import { cn } from "@repo/ui/lib/utils";
import type { PipelineData } from "@repo/schemas";
import { ResourceName } from "../../../constants";
import { StatusPill, Tag } from "../../../components/primitives";
import { parsePipelineAppConfig } from "../../CanvasPage/utils/pipelineAppConfig";
import type { PipelineMetrics } from "../pipelineMetrics";

const NODE_TYPE_COLORS: Record<string, string> = {
  input: "bg-emerald-100 text-emerald-700",
  skill: "bg-violet-100 text-violet-700",
  condition: "bg-amber-100 text-amber-700",
  output: "bg-blue-100 text-blue-700",
};

const formatDuration = (durationMs: number | null) => {
  if (durationMs === null) return "--";
  if (durationMs < 1000) return `${durationMs}ms`;
  if (durationMs < 60_000) return `${Math.round(durationMs / 1000)}s`;

  return `${Math.round(durationMs / 60_000)}m`;
};

export interface PipelineCardProps {
  isPlaying?: boolean;
  metrics: PipelineMetrics;
  onPlay?: () => void;
  onSchedule?: () => void;
  pipeline: PipelineData;
}

export const PipelineCard = ({
  isPlaying = false,
  metrics,
  onPlay,
  onSchedule,
  pipeline,
}: PipelineCardProps) => {
  const navigate = useNavigate();
  const { t, i18n } = useTranslation();
  const { mutate: deletePipeline } = useDelete();
  const isPackagedApp = Boolean(parsePipelineAppConfig(pipeline.sharedContext).appConfig?.enabled);
  const typeCounts = pipeline.nodes.reduce<Record<string, number>>((acc, node) => {
    const type = node.type ?? "unknown";
    acc[type] = (acc[type] ?? 0) + 1;

    return acc;
  }, {});
  const updatedAt =
    pipeline.updatedAt instanceof Date ? pipeline.updatedAt : new Date(pipeline.updatedAt);
  const relativeMinutes = Math.round((updatedAt.getTime() - Date.now()) / 60_000);
  const relativeTime = new Intl.RelativeTimeFormat(i18n.language, {
    numeric: "auto",
  }).format(
    Math.abs(relativeMinutes) < 60 ? relativeMinutes : Math.round(relativeMinutes / 60),
    Math.abs(relativeMinutes) < 60 ? "minute" : "hour",
  );

  const handleOpen = () => {
    void navigate({ to: "/canvas", search: { id: pipeline.id } });
  };

  const handleDelete = () => {
    deletePipeline({ resource: ResourceName.pipelines, id: pipeline.id });
  };
  const handleSchedule = () => onSchedule?.();
  const handlePlayClick = (event: React.MouseEvent<HTMLButtonElement>) => {
    event.stopPropagation();
    onPlay?.();
  };

  return (
    <Card
      interactive
      className="group relative min-h-64 overflow-hidden p-4 focus-within:ring-2 focus-within:ring-ring"
      variant="surface"
    >
      <Button
        unstyled
        aria-label={t("pipelines.openPipeline", { name: pipeline.name })}
        className="absolute inset-0 z-0 cursor-pointer"
        type="button"
        onClick={handleOpen}
      />

      <div className="pointer-events-none relative z-10 flex h-full flex-col">
        <div className="flex min-w-0 items-center gap-3">
          <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-foreground transition-colors group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground">
            <GitBranch className="h-4 w-4" />
          </div>
          <span className="flex min-w-0 items-center gap-1 text-[11.5px] text-muted-foreground">
            <Clock className="h-3 w-3 shrink-0 opacity-75" />
            <span className="truncate">{relativeTime}</span>
          </span>
          <div className="pointer-events-auto ml-auto flex shrink-0 items-center gap-1 opacity-100 transition-opacity [@media(hover:hover)]:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100">
            {onSchedule ? (
              <Button
                aria-label={t("pipelines.schedulePipeline", {
                  name: pipeline.name,
                })}
                className="size-7 text-muted-foreground"
                size="icon"
                type="button"
                variant="ghost"
                onClick={handleSchedule}
              >
                <CalendarClock className="h-3.5 w-3.5" />
              </Button>
            ) : null}
            <Button
              aria-label={t("pipelines.deletePipeline", { name: pipeline.name })}
              className="size-7 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
              size="icon"
              type="button"
              variant="ghost"
              onClick={handleDelete}
            >
              <Trash2 className="h-3.5 w-3.5" />
            </Button>
            <Button
              aria-label={t("pipelines.viewDetails", { name: pipeline.name })}
              className="size-7 text-muted-foreground"
              nativeButton={false}
              render={<Link params={{ pipelineId: pipeline.id }} to="/pipelines/$pipelineId" />}
              size="icon"
              variant="ghost"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </Button>
          </div>
        </div>

        <h3 className="mt-3.5 truncate text-[15px] font-semibold tracking-[-0.015em] text-foreground transition-colors group-hover:text-primary">
          {pipeline.name}
        </h3>
        <p className="mt-1 line-clamp-2 min-h-9 text-[12.5px] leading-relaxed text-pretty text-muted-foreground">
          {pipeline.description || t("pipelines.noDescription")}
        </p>

        <div className="mt-3 grid grid-cols-2 divide-x divide-border/60 rounded-lg border border-border/70 bg-surface-2/60 px-2 py-2.5 text-center">
          <div>
            <div className="text-sm font-semibold tabular-nums text-foreground">
              {metrics.totalRuns}
            </div>
            <div className="mt-0.5 text-[10.5px] text-muted-foreground">
              {t("pipelines.stats.runs")}
            </div>
          </div>
          <div>
            <div className="text-sm font-semibold tabular-nums text-foreground">
              {formatDuration(metrics.avgDurationMs)}
            </div>
            <div className="mt-0.5 text-[10.5px] text-muted-foreground">
              {t("pipelines.stats.avgDuration")}
            </div>
          </div>
        </div>

        <div className="mt-3 flex min-h-5 flex-wrap gap-1.5">
          {isPackagedApp && (
            <Badge data-testid="pipeline-card-packaged-badge" variant="secondary">
              <AppWindow className="mr-1 size-3" />
              已封装应用
            </Badge>
          )}
          {metrics.isSavedSkill && <Badge variant="secondary">{t("pipelines.savedSkill")}</Badge>}
          {metrics.isScheduled && <Badge variant="secondary">{t("pipelines.scheduled")}</Badge>}
          {pipeline.status && (
            <StatusPill label={t(`pipelines.status.${pipeline.status}`)} status={pipeline.status} />
          )}
          {Object.entries(typeCounts).map(([type, count]) => (
            <Tag key={type} className={cn(NODE_TYPE_COLORS[type] ?? "bg-muted text-foreground/70")}>
              {count} {t(`pipelines.nodeTypes.${type}`, { defaultValue: type })}
            </Tag>
          ))}
        </div>

        <div className="mt-auto flex items-center justify-between gap-2 pt-4 text-xs text-muted-foreground">
          <span>{t("pipelines.nodes", { count: pipeline.nodes.length })}</span>
          <div className="pointer-events-auto flex items-center gap-2">
            {isPackagedApp ? (
              <Button
                className="h-7 gap-1 rounded-md px-2 text-[11px]"
                data-testid="pipeline-card-open-app"
                nativeButton={false}
                render={<Link search={{ id: pipeline.id, mode: "app" }} to="/canvas" />}
                size="sm"
                variant="outline"
              >
                <AppWindow className="size-3" />
                <span>打开应用</span>
              </Button>
            ) : null}
            <Button
              aria-label={t("pipelines.runPipeline", {
                name: pipeline.name,
                defaultValue: `运行 ${pipeline.name}`,
              })}
              className="h-7 gap-1.5 rounded-md px-2.5 text-xs font-medium"
              data-testid="pipeline-card-play"
              disabled={isPlaying}
              size="sm"
              type="button"
              variant="default"
              onClick={handlePlayClick}
            >
              {isPlaying ? (
                <Loader2 className="size-3 animate-spin motion-reduce:animate-none" />
              ) : (
                <Play className="size-3 fill-current" />
              )}
              <span>
                {isPlaying
                  ? t("pipelines.starting", { defaultValue: "启动中..." })
                  : t("executionUi.run", { defaultValue: "运行" })}
              </span>
            </Button>
          </div>
        </div>
      </div>
    </Card>
  );
};
