import { useMemo, useState } from "react";
import { Brain, ChevronRight, Loader2, Sparkles } from "lucide-react";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import type { LiveTurnSegment } from "../../components/GlobalAgentControl/agentControlStore";
import { MarkdownContent } from "../../components/MarkdownContent";
import { AnimatedCollapse } from "./AnimatedCollapse";
import {
  classifyToolAction,
  summarizeActionTarget,
  type ExtractedAgentAction,
} from "./orderActionExtractor";
import { OrderActionRow } from "./OrderActionRow";

export interface OrderStepExecutionDisclosureProps {
  isRunning: boolean;
  segments: readonly LiveTurnSegment[];
}

const buildProcessSummary = (segments: readonly LiveTurnSegment[]): string => {
  const tools = segments.filter(
    (segment): segment is Extract<LiveTurnSegment, { kind: "tool" }> => segment.kind === "tool",
  );
  const thinkingCount = segments.filter((segment) => segment.kind === "thinking").length;

  const counts = { file: 0, command: 0, read: 0, tool: 0 };
  for (const tool of tools) {
    const { category } = classifyToolAction(tool.name);
    counts[category] += 1;
  }

  const breakdown: string[] = [];
  if (counts.file > 0) breakdown.push(`写入/修改 ${counts.file} 文件`);
  if (counts.command > 0) breakdown.push(`${counts.command} 条命令`);
  if (counts.read > 0) breakdown.push(`${counts.read} 次读取`);
  if (counts.tool > 0) breakdown.push(`${counts.tool} 次工具`);

  if (tools.length > 0) {
    const detail = breakdown.length > 0 ? `（${breakdown.join(" · ")}）` : "";

    return `已执行 ${tools.length} 项操作${detail}`;
  }

  if (thinkingCount > 0) {
    return `已完成 ${thinkingCount} 步思考`;
  }

  return "查看执行过程";
};

const buildLiveStatusText = (segments: readonly LiveTurnSegment[]): string => {
  const last = segments.at(-1);
  if (!last) return "正在思考与准备执行…";
  if (last.kind === "thinking" && last.active) return "正在思考…";
  if (last.kind === "tool" && last.status === "running") {
    const { verbLabel } = classifyToolAction(last.name);
    const target = summarizeActionTarget(last.name, last.input);

    return `正在${verbLabel}：${target}`;
  }

  return "正在整理回复…";
};

export const OrderStepExecutionDisclosure = ({
  isRunning,
  segments,
}: OrderStepExecutionDisclosureProps) => {
  const [expandedOverride, setExpandedOverride] = useState<boolean | null>(null);
  const [openThinkingIds, setOpenThinkingIds] = useState<Readonly<Record<string, boolean>>>({});

  const toolIndexById = useMemo(() => {
    const map = new Map<string, ExtractedAgentAction>();
    const toolSegments = segments.filter(
      (segment): segment is Extract<LiveTurnSegment, { kind: "tool" }> => segment.kind === "tool",
    );
    toolSegments.forEach((segment, index) => {
      const { category, verbLabel } = classifyToolAction(segment.name);
      map.set(segment.id, {
        id: segment.id,
        index: index + 1,
        rawName: segment.name,
        verbLabel,
        category,
        target: summarizeActionTarget(segment.name, segment.input),
        status: segment.status,
        ...(segment.input === undefined ? {} : { input: segment.input }),
        ...(segment.output === undefined ? {} : { output: segment.output }),
      });
    });

    return map;
  }, [segments]);

  if (!isRunning && segments.length === 0) return null;

  const isExpanded = expandedOverride ?? false;
  const headerLabel = isRunning ? buildLiveStatusText(segments) : buildProcessSummary(segments);

  const handleToggleExpanded = () => {
    setExpandedOverride(!isExpanded);
  };

  const handleToggleThinking = (segmentId: string) => () => {
    setOpenThinkingIds((current) => ({ ...current, [segmentId]: !current[segmentId] }));
  };

  return (
    <div
      className="rounded-xl border border-border/65 bg-surface/75 transition-colors"
      data-state={isExpanded ? "open" : "closed"}
      data-testid="order-step-execution-disclosure"
    >
      <Button
        unstyled
        aria-expanded={isExpanded}
        className="flex w-full cursor-pointer items-center gap-2 px-3 py-2 text-left text-xs text-muted-foreground transition-colors hover:text-foreground"
        data-testid="order-step-execution-toggle"
        type="button"
        onClick={handleToggleExpanded}
      >
        {isRunning ? (
          <Loader2 className="size-3.5 shrink-0 animate-spin text-cobalt motion-reduce:animate-none" />
        ) : (
          <Sparkles className="size-3.5 shrink-0 text-muted-foreground/80" />
        )}
        <span className="min-w-0 flex-1 truncate">{headerLabel}</span>
        {segments.length > 0 ? (
          <span className="inline-flex shrink-0 items-center gap-0.5 text-[11px] text-muted-foreground/80">
            <span>{isExpanded ? "收起详情" : "展开过程"}</span>
            <ChevronRight
              className={cn(
                "size-3.5 transition-transform duration-200 ease-out motion-reduce:transition-none",
                isExpanded && "rotate-90",
              )}
            />
          </span>
        ) : null}
      </Button>

      {segments.length > 0 ? (
        <AnimatedCollapse open={isExpanded} testId="order-step-execution-collapse">
          <div
            className="space-y-2 border-t border-border/60 bg-background/60 p-2.5"
            data-testid="order-step-execution-body"
          >
            {segments.map((segment) => {
              if (segment.kind === "thinking") {
                const thinkingOpen = openThinkingIds[segment.id] === true;
                const hasText = segment.text.trim().length > 0;
                const handleThinkingRowClick = hasText
                  ? handleToggleThinking(segment.id)
                  : undefined;

                return (
                  <div
                    key={segment.id}
                    className="rounded-lg border border-border/60 bg-surface-2/40"
                    data-state={thinkingOpen ? "open" : "closed"}
                    data-testid="order-step-thinking-row"
                  >
                    <Button
                      unstyled
                      aria-expanded={hasText ? thinkingOpen : undefined}
                      className={cn(
                        "flex w-full items-center gap-1.5 px-2.5 py-1.5 text-left text-[11px] text-muted-foreground",
                        hasText ? "cursor-pointer hover:text-foreground" : "cursor-default",
                      )}
                      type="button"
                      onClick={handleThinkingRowClick}
                    >
                      {hasText ? (
                        <ChevronRight
                          className={cn(
                            "size-3 shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none",
                            thinkingOpen && "rotate-90",
                          )}
                        />
                      ) : null}
                      <Brain className="size-3 shrink-0" />
                      <span>{segment.active ? "思考中…" : "思考过程"}</span>
                    </Button>
                    {hasText ? (
                      <AnimatedCollapse open={thinkingOpen}>
                        <pre className="max-h-44 overflow-auto border-t border-border/50 px-3 py-2 font-mono text-[11px] leading-5 whitespace-pre-wrap break-words text-muted-foreground">
                          {segment.text.trim()}
                        </pre>
                      </AnimatedCollapse>
                    ) : null}
                  </div>
                );
              }

              if (segment.kind === "tool") {
                const action = toolIndexById.get(segment.id);
                if (!action) return null;

                return (
                  <div
                    key={segment.id}
                    className="overflow-hidden rounded-lg border border-border/65 bg-surface"
                  >
                    <OrderActionRow action={action} />
                  </div>
                );
              }

              if (!segment.text.trim()) return null;

              return (
                <div
                  key={segment.id}
                  className="rounded-lg px-2 py-1 text-xs leading-relaxed text-foreground/85"
                >
                  <MarkdownContent className="text-xs leading-5" content={segment.text} />
                </div>
              );
            })}
          </div>
        </AnimatedCollapse>
      ) : null}
    </div>
  );
};
