import { useState } from "react";
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  ListTree,
  LoaderCircle,
  Wrench,
} from "lucide-react";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { JsonOutputView } from "../JsonOutputView";
import { MarkdownContent } from "../MarkdownContent";
import type { LiveTurnSegment } from "./agentControlStore";

const COLLAPSE_BOTTOM_THRESHOLD = 4;

const formatToolName = (name: string): string =>
  name.replace(/^mcp__ordine_control__/u, "").replace(/^ordine_/u, "ordine.");

const formatPayloadPreview = (value: unknown): string => {
  if (typeof value === "string") return value.trim();
  if (value === undefined || value === null) return "";

  return JSON.stringify(value, null, 2);
};

const phaseLabel = (phase: string | null, isThinking: boolean): string => {
  if (phase === "retrying") return "上游连接中断，自动续跑中…";
  if (isThinking || phase === "thinking") return "思考中…";
  if (phase === "tool") return "调用工具…";
  if (phase === "streaming") return "正在回复…";
  if (phase === "starting") return "正在连接…";

  return "处理中…";
};

const isVisibleSegment = (segment: LiveTurnSegment): boolean => {
  if (segment.kind === "text") return segment.text.trim().length > 0;
  if (segment.kind === "thinking") return segment.active || segment.text.trim().length > 0;

  return true;
};

const splitTurnSegments = (
  segments: readonly LiveTurnSegment[],
): {
  processSegments: LiveTurnSegment[];
  finalSegment: Extract<LiveTurnSegment, { kind: "text" }> | null;
} => {
  const visible = segments.filter(isVisibleSegment);
  const last = visible.at(-1);
  if (last?.kind === "text") {
    return {
      processSegments: visible.slice(0, -1),
      finalSegment: last,
    };
  }

  return {
    processSegments: visible,
    finalSegment: null,
  };
};

const summarizeProcessSegments = (
  segments: readonly LiveTurnSegment[],
): {
  label: string;
  hasRunningTool: boolean;
} => {
  const toolSegments = segments.filter(
    (segment): segment is Extract<LiveTurnSegment, { kind: "tool" }> => segment.kind === "tool",
  );
  const failedToolCount = toolSegments.filter((segment) => segment.status === "failed").length;
  const hasRunningTool = toolSegments.some((segment) => segment.status === "running");
  const thinkingCount = segments.filter((segment) => segment.kind === "thinking").length;
  const noteCount = segments.filter((segment) => segment.kind === "text").length;

  const parts: string[] = [];
  if (toolSegments.length > 0) {
    parts.push(
      failedToolCount > 0
        ? `${toolSegments.length} 次工具（${failedToolCount} 失败）`
        : `${toolSegments.length} 次工具`,
    );
  }
  if (thinkingCount > 0) {
    parts.push(`${thinkingCount} 次思考`);
  }
  if (toolSegments.length === 0 && thinkingCount === 0 && noteCount > 0) {
    parts.push(`${noteCount} 条过程记录`);
  }

  return {
    label: parts.length > 0 ? `执行过程 · ${parts.join(" · ")}` : "执行过程",
    hasRunningTool,
  };
};

export interface AgentLiveTurnBubbleProps {
  isRunning: boolean;
  isThinking: boolean;
  livePhase: string | null;
  liveSegments: readonly LiveTurnSegment[];
  testId?: string;
}

export const AgentLiveTurnBubble = ({
  isRunning,
  isThinking,
  livePhase,
  liveSegments,
  testId = "agent-live-turn",
}: AgentLiveTurnBubbleProps) => {
  const [processExpandedOverride, setProcessExpandedOverride] = useState<boolean | null>(null);
  const [thinkingCollapsedMap, setThinkingCollapsedMap] = useState<
    Readonly<Record<string, boolean>>
  >({});
  const [expandedToolIds, setExpandedToolIds] = useState<Readonly<Record<string, boolean>>>({});

  if (!isRunning && liveSegments.length === 0) return null;

  const { processSegments, finalSegment } = splitTurnSegments(liveSegments);
  const isProcessExpanded = processExpandedOverride ?? isRunning;
  const processSummary = summarizeProcessSegments(processSegments);

  const handleToggleProcess = () => {
    setProcessExpandedOverride(!isProcessExpanded);
  };

  const renderSegment = (segment: LiveTurnSegment) => {
    if (segment.kind === "thinking") {
      const defaultOpen = segment.active;
      const expanded =
        thinkingCollapsedMap[segment.id] === undefined
          ? defaultOpen
          : !thinkingCollapsedMap[segment.id];
      const handleToggleThinking = () =>
        setThinkingCollapsedMap((current) => ({ ...current, [segment.id]: expanded }));

      return (
        <div
          key={segment.id}
          className="rounded-[3px] border border-border/80 bg-surface-2/70"
          data-testid="agent-live-thinking"
        >
          <Button
            unstyled
            className="flex w-full items-center gap-1.5 px-2 py-1.5 text-left font-mono text-[10px] font-medium text-muted-foreground hover:text-foreground"
            type="button"
            onClick={handleToggleThinking}
          >
            {expanded ? (
              <ChevronDown className="size-3 shrink-0" />
            ) : (
              <ChevronRight className="size-3 shrink-0" />
            )}
            <Brain className="size-3 shrink-0" />
            <span>{segment.active ? "思考中…" : "思考过程"}</span>
          </Button>
          {expanded && segment.text.trim() ? (
            <pre className="max-h-40 overflow-auto border-t border-border/60 px-2.5 py-2 font-mono text-[11px] leading-4 whitespace-pre-wrap break-words text-muted-foreground">
              {segment.text}
            </pre>
          ) : null}
        </div>
      );
    }

    if (segment.kind === "tool") {
      const expanded = expandedToolIds[segment.id] === true;
      const inputText = formatPayloadPreview(segment.input);
      const outputText = formatPayloadPreview(segment.output);
      const hasDetails = inputText.length > 0 || outputText.length > 0;
      const handleToggleTool = () => {
        if (!hasDetails) return;
        setExpandedToolIds((current) => ({ ...current, [segment.id]: !expanded }));
      };

      return (
        <div
          key={segment.id}
          className="rounded-[3px] border border-border/80 bg-surface-2/55"
          data-status={segment.status}
          data-testid="agent-live-tool"
        >
          <Button
            unstyled
            className={cn(
              "flex w-full items-center gap-1.5 px-2 py-1.5 text-left text-[11px]",
              hasDetails ? "cursor-pointer hover:bg-surface-2" : "cursor-default",
            )}
            type="button"
            onClick={handleToggleTool}
          >
            {segment.status === "running" ? (
              <LoaderCircle className="size-3 shrink-0 animate-spin text-foreground motion-reduce:animate-none" />
            ) : segment.status === "failed" ? (
              <AlertCircle className="size-3 shrink-0 text-destructive" />
            ) : (
              <CheckCircle2 className="size-3 shrink-0 text-success" />
            )}
            <Wrench className="size-3 shrink-0 text-muted-foreground" />
            <span className="min-w-0 flex-1 truncate font-mono text-[11px] text-foreground">
              {formatToolName(segment.name)}
            </span>
            {hasDetails ? (
              expanded ? (
                <ChevronDown className="size-3 shrink-0 text-muted-foreground" />
              ) : (
                <ChevronRight className="size-3 shrink-0 text-muted-foreground" />
              )
            ) : null}
          </Button>
          {expanded && hasDetails ? (
            <div className="space-y-2 border-t border-border/60 px-2.5 py-2 font-mono text-[10px] text-muted-foreground">
              {inputText ? (
                <JsonOutputView
                  compact
                  label="Input"
                  maxHeightClassName="max-h-36"
                  value={segment.input}
                />
              ) : null}
              {outputText ? (
                <JsonOutputView
                  compact
                  label="Output"
                  maxHeightClassName="max-h-48"
                  value={segment.output}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      );
    }

    return (
      <div key={segment.id} className="min-w-0" data-testid="agent-live-text">
        <MarkdownContent className="text-xs leading-5" content={segment.text} />
      </div>
    );
  };

  return (
    <article
      className="mr-auto min-w-0 w-full max-w-[96%] space-y-2 rounded-[4px] border border-foreground/15 bg-background/95 px-3 py-2.5 text-xs text-foreground shadow-[2px_2px_0_rgb(23_25_29/8%)] dark:border-white/12 dark:shadow-[2px_2px_0_rgb(0_0_0/45%)]"
      data-testid={testId}
    >
      {isRunning && (
        <div className="flex items-center gap-1.5 font-mono text-[10px] tracking-wide text-muted-foreground">
          <span
            aria-hidden="true"
            className="ordine-pixel-cursor inline-block size-1.5 bg-foreground"
          />
          <span>{phaseLabel(livePhase, isThinking)}</span>
        </div>
      )}

      {processSegments.length > 0 ? (
        <div
          className="rounded-[3px] border border-border/80 bg-surface-2/35"
          data-state={isProcessExpanded ? "open" : "closed"}
          data-testid="agent-turn-process"
        >
          <Button
            unstyled
            aria-expanded={isProcessExpanded}
            className="flex w-full cursor-pointer items-center gap-1.5 px-2 py-1.5 text-left font-mono text-[10px] font-medium text-muted-foreground transition-colors hover:bg-surface-2/75 hover:text-foreground"
            data-testid="agent-turn-process-toggle"
            type="button"
            onClick={handleToggleProcess}
          >
            {isProcessExpanded ? (
              <ChevronDown className="size-3 shrink-0" />
            ) : (
              <ChevronRight className="size-3 shrink-0" />
            )}
            {isRunning && processSummary.hasRunningTool ? (
              <LoaderCircle className="size-3 shrink-0 animate-spin text-foreground motion-reduce:animate-none" />
            ) : (
              <ListTree className="size-3 shrink-0" />
            )}
            <span className="min-w-0 flex-1 truncate tabular-nums">{processSummary.label}</span>
            <span className="shrink-0 text-[10px] text-muted-foreground/80">
              {isProcessExpanded ? "收起" : "展开"}
            </span>
          </Button>
          {isProcessExpanded ? (
            <div
              className="space-y-2 border-t border-border/60 p-2"
              data-testid="agent-turn-process-body"
            >
              {processSegments.map(renderSegment)}
              {processSegments.length >= COLLAPSE_BOTTOM_THRESHOLD ? (
                <Button
                  unstyled
                  className="flex w-full cursor-pointer items-center justify-center gap-1 rounded-[3px] border border-border/70 bg-background/70 py-1 font-mono text-[10px] text-muted-foreground transition-colors hover:bg-surface-2 hover:text-foreground"
                  data-testid="agent-turn-process-collapse-bottom"
                  type="button"
                  onClick={handleToggleProcess}
                >
                  <ChevronUp className="size-3 shrink-0" />
                  <span>收起执行过程</span>
                </Button>
              ) : null}
            </div>
          ) : null}
        </div>
      ) : null}

      {finalSegment ? (
        <div className="min-w-0" data-testid="agent-live-text">
          <MarkdownContent className="text-xs leading-5" content={finalSegment.text} />
        </div>
      ) : null}
    </article>
  );
};
