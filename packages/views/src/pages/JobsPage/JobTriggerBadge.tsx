import { Bot, CalendarClock, Globe, KeyRound, Laptop, Monitor, Radio, Webhook } from "lucide-react";
import type { ExecutionJobSummary, ExecutionTriggerMetadata } from "@repo/schemas";
import { cn } from "@repo/ui/lib/utils";

export interface JobTriggerBadgeProps {
  className?: string;
  compact?: boolean;
  job: Pick<ExecutionJobSummary, "subjectId" | "triggeredBy">;
}

type TriggerPresentation = {
  icon: typeof Monitor;
  label: string;
  title: string;
  toneClass: string;
};

const describeTrigger = (
  triggeredBy: ExecutionTriggerMetadata | undefined,
  subjectId: string | undefined,
  compact: boolean,
): TriggerPresentation => {
  if (triggeredBy) {
    const relaySuffix = triggeredBy.viaRelay ? " · Relay" : "";
    if (triggeredBy.kind === "desktop") {
      if (triggeredBy.remote) {
        return {
          icon: triggeredBy.viaRelay ? Radio : Laptop,
          label: compact ? triggeredBy.label : `${triggeredBy.label} · 桌面端${relaySuffix}`,
          title: `由 ${triggeredBy.label} 桌面端${triggeredBy.viaRelay ? "经 Relay 远程" : "远程"}触发`,
          toneClass: "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300",
        };
      }

      return {
        icon: Monitor,
        label: compact ? triggeredBy.label : `${triggeredBy.label} · 桌面端`,
        title: `由 ${triggeredBy.label} 桌面端直接触发`,
        toneClass: "border-border bg-surface-2 text-foreground/80",
      };
    }
    if (triggeredBy.kind === "api_key") {
      return {
        icon: triggeredBy.viaRelay ? Radio : KeyRound,
        label: compact ? `API · ${triggeredBy.label}` : `API · ${triggeredBy.label}${relaySuffix}`,
        title: `由外部 API 密钥「${triggeredBy.label}」${triggeredBy.viaRelay ? "经 Relay " : ""}触发`,
        toneClass: "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300",
      };
    }
    if (triggeredBy.kind === "grant") {
      return {
        icon: triggeredBy.viaRelay ? Radio : Globe,
        label: compact ? triggeredBy.label : `授权 · ${triggeredBy.label}${relaySuffix}`,
        title: `由外部授权主体「${triggeredBy.label}」${triggeredBy.viaRelay ? "经 Relay " : ""}触发`,
        toneClass: "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300",
      };
    }
    if (triggeredBy.kind === "http_trigger") {
      return {
        icon: Webhook,
        label: compact
          ? `HTTP · ${triggeredBy.label}`
          : `HTTP · ${triggeredBy.label}${relaySuffix}`,
        title: `由 HTTP 接口（${triggeredBy.label}）${triggeredBy.viaRelay ? "经 Relay " : ""}触发`,
        toneClass: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      };
    }
    if (triggeredBy.kind === "schedule") {
      return {
        icon: CalendarClock,
        label: compact ? "定时" : `定时 · ${triggeredBy.label}`,
        title: `由 ${triggeredBy.label} 定时任务自动触发`,
        toneClass: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
      };
    }
    if (triggeredBy.kind === "agent") {
      return {
        icon: Bot,
        label: compact ? "智能体" : `智能体 · ${triggeredBy.label}`,
        title: `由 ${triggeredBy.label} 智能体触发`,
        toneClass: "border-indigo-500/25 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
      };
    }
  }

  if (subjectId && subjectId !== "owner") {
    return {
      icon: Globe,
      label: compact ? subjectId : `授权 · ${subjectId}`,
      title: `由外部授权主体「${subjectId}」触发`,
      toneClass: "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300",
    };
  }

  return {
    icon: Monitor,
    label: compact ? "历史" : "历史（未记录来源）",
    title:
      "该记录创建于来源追踪启用之前；新发起的每次运行都会记录精确的发起方与通道（桌面端节点名 / API 密钥 / 外部授权 / Relay）",
    toneClass: "border-border/70 bg-surface-2/60 text-muted-foreground/80",
  };
};

export const JobTriggerBadge = ({ className, compact = false, job }: JobTriggerBadgeProps) => {
  const presentation = describeTrigger(job.triggeredBy, job.subjectId, compact);
  const Icon = presentation.icon;

  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1 rounded-md border px-1.5 py-0.5 text-[10.5px] font-medium leading-none",
        presentation.toneClass,
        className,
      )}
      data-testid="job-trigger-badge"
      title={presentation.title}
    >
      <Icon className="size-3 shrink-0" />
      <span className="truncate">{presentation.label}</span>
    </span>
  );
};
