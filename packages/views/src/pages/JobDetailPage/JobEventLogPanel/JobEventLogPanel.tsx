import { useMemo, useState } from "react";
import { Terminal } from "lucide-react";
import type { ExecutionEvent } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { formatShortTime } from "../jobDetailUtils";

export interface JobEventLogPanelProps {
  events: readonly ExecutionEvent[];
}

type LogFilter = "all" | "node_state" | "runtime_event" | "job_state";

const LOG_FILTERS: readonly { id: LogFilter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "node_state", label: "节点" },
  { id: "runtime_event", label: "输出" },
  { id: "job_state", label: "任务" },
];

const summarizeEvent = (event: ExecutionEvent): string => {
  if (event.type === "node_state" && typeof event.payload.state === "string") {
    return `节点状态 → ${event.payload.state}`;
  }
  if (event.type === "job_state" && typeof event.payload.state === "string") {
    return `任务状态 → ${event.payload.state}`;
  }
  if (event.type === "runtime_event") {
    if (typeof event.payload.text === "string" && event.payload.text.trim().length > 0) {
      return event.payload.text.trim().slice(0, 140);
    }
    if (typeof event.payload.type === "string") {
      const phase = typeof event.payload.phase === "string" ? ` · ${event.payload.phase}` : "";
      const status = typeof event.payload.status === "string" ? ` · ${event.payload.status}` : "";

      return `${event.payload.type}${phase}${status}`;
    }
  }
  if (typeof event.payload.message === "string" && event.payload.message.trim().length > 0) {
    return event.payload.message.trim();
  }

  return event.type;
};

export const JobEventLogPanel = ({ events }: JobEventLogPanelProps) => {
  const [filter, setFilter] = useState<LogFilter>("all");
  const handleSelectFilter = (next: LogFilter) => setFilter(next);

  const filtered = useMemo(() => {
    const ordered = [...events].sort((left, right) => right.sequence - left.sequence);
    if (filter === "all") return ordered.slice(0, 80);

    return ordered.filter((event) => event.type === filter).slice(0, 80);
  }, [events, filter]);

  return (
    <section
      aria-label="实时执行日志"
      className="overflow-hidden rounded-xl border border-border bg-surface"
      data-testid="job-event-log-panel"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/70 px-4 py-3">
        <div className="flex items-center gap-2">
          <Terminal className="size-3.5 text-muted-foreground" />
          <h2 className="text-xs font-semibold text-foreground">执行日志</h2>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {events.length}
          </span>
        </div>
        <div className="flex items-center gap-1">
          {LOG_FILTERS.map((item) => (
            <Button
              key={item.id}
              unstyled
              className={cn(
                "rounded-md px-2 py-0.5 text-[11px] font-medium transition-colors",
                filter === item.id
                  ? "bg-foreground text-background"
                  : "text-muted-foreground hover:bg-surface-2 hover:text-foreground",
              )}
              type="button"
              onClick={() => handleSelectFilter(item.id)}
            >
              {item.label}
            </Button>
          ))}
        </div>
      </div>

      <div className="max-h-96 divide-y divide-border/50 overflow-y-auto">
        {filtered.length === 0 ? (
          <div className="px-4 py-8 text-center text-xs text-muted-foreground">暂无事件日志</div>
        ) : (
          filtered.map((event) => (
            <div key={event.sequence} className="space-y-1 px-3.5 py-2.5 text-xs">
              <div className="flex items-center justify-between gap-2">
                <div className="flex min-w-0 items-center gap-1.5">
                  <span className="font-mono text-[10px] tabular-nums text-muted-foreground">
                    #{event.sequence}
                  </span>
                  {event.nodeId ? (
                    <span className="truncate rounded bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] text-foreground">
                      {event.nodeId}
                    </span>
                  ) : null}
                </div>
                <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
                  {formatShortTime(event.createdAt)}
                </span>
              </div>
              <p className="break-words text-[11.5px] leading-5 text-muted-foreground">
                {summarizeEvent(event)}
              </p>
            </div>
          ))
        )}
      </div>
    </section>
  );
};
