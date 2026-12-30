import { Bot, CalendarClock, Globe, KeyRound, Monitor, Radio, Webhook } from "lucide-react";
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
    const relayPrefix = triggeredBy.viaRelay ? "Relay · " : "";
    if (triggeredBy.kind === "api_key") {
      return {
        icon: triggeredBy.viaRelay ? Radio : KeyRound,
        label: compact ? "远程 API" : `${relayPrefix}远程 API · ${triggeredBy.label}`,
        title: `由外部 API 密钥「${triggeredBy.label}」${triggeredBy.viaRelay ? "经 Relay 中继" : "远程"}触发`,
        toneClass: "border-sky-500/25 bg-sky-500/10 text-sky-700 dark:text-sky-300",
      };
    }
    if (triggeredBy.kind === "grant") {
      return {
        icon: triggeredBy.viaRelay ? Radio : Globe,
        label: compact
          ? `远端 · ${triggeredBy.label}`
          : `${relayPrefix}远程授权 · ${triggeredBy.label}`,
        title: `由外部授权主体「${triggeredBy.label}」${triggeredBy.viaRelay ? "经 Relay 中继" : "远程"}触发`,
        toneClass: "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300",
      };
    }
    if (triggeredBy.kind === "http_trigger") {
      return {
        icon: Webhook,
        label: compact ? "HTTP" : `${relayPrefix}HTTP · ${triggeredBy.label}`,
        title: `由 HTTP 接口（${triggeredBy.label}）${triggeredBy.viaRelay ? "经 Relay 中继" : ""}触发`,
        toneClass: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
      };
    }
    if (triggeredBy.kind === "schedule") {
      return {
        icon: CalendarClock,
        label: compact ? "定时" : triggeredBy.label,
        title: `由定时任务「${triggeredBy.label}」自动触发`,
        toneClass: "border-amber-500/25 bg-amber-500/10 text-amber-700 dark:text-amber-300",
      };
    }
    if (triggeredBy.kind === "agent") {
      return {
        icon: Bot,
        label: compact ? "智能体" : triggeredBy.label,
        title: `由智能体（${triggeredBy.label}）触发`,
        toneClass: "border-indigo-500/25 bg-indigo-500/10 text-indigo-700 dark:text-indigo-300",
      };
    }
    if (triggeredBy.kind === "desktop") {
      return {
        icon: triggeredBy.viaRelay ? Radio : Monitor,
        label: compact ? "本机" : triggeredBy.remote ? `${relayPrefix}远程桌面` : "桌面端手动",
        title: triggeredBy.remote ? "由远程桌面端手动触发" : "由本机桌面端手动触发",
        toneClass: "border-border bg-surface-2 text-muted-foreground",
      };
    }
  }

  if (subjectId && subjectId !== "owner") {
    return {
      icon: Globe,
      label: compact ? `远端 · ${subjectId}` : `远程主体 · ${subjectId}`,
      title: `由外部主体「${subjectId}」触发`,
      toneClass: "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-300",
    };
  }

  return {
    icon: Monitor,
    label: compact ? "历史" : "未记录来源",
    title: "该历史记录创建于来源追踪启用之前（远端节点升级后将自动记录触发来源）",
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
