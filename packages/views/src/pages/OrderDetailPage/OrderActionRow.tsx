import { useState } from "react";
import { AlertCircle, CheckCircle2, ChevronRight, Loader2 } from "lucide-react";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { JsonOutputView } from "../../components/JsonOutputView";
import { AnimatedCollapse } from "./AnimatedCollapse";
import type { ExtractedAgentAction, OrderActionCategory } from "./orderActionExtractor";

export interface OrderActionRowProps {
  action: ExtractedAgentAction;
}

const CATEGORY_BADGE_STYLES: Record<OrderActionCategory, string> = {
  file: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400",
  command: "border-cobalt/25 bg-cobalt/10 text-cobalt",
  read: "border-border bg-surface-2 text-muted-foreground",
  tool: "border-violet-500/25 bg-violet-500/10 text-violet-700 dark:text-violet-400",
};

const MAX_TEXT_PREVIEW_CHARS = 8000;

const asRecord = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : null;

const pickString = (
  record: Record<string, unknown> | null,
  keys: readonly string[],
): string | null => {
  if (!record) return null;
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim().length > 0) return value;
  }

  return null;
};

const formatSizeTag = (action: ExtractedAgentAction): string | null => {
  if (action.category !== "file") return null;
  const record = asRecord(action.input);
  const content = pickString(record, ["content", "newText", "new_string"]);
  if (!content) return null;
  const bytes = new TextEncoder().encode(content).length;
  if (bytes < 1024) return `${bytes} B`;

  return `${(bytes / 1024).toFixed(1)} KB`;
};

const clipPreview = (text: string): string => {
  const trimmed = text.trim();
  if (trimmed.length <= MAX_TEXT_PREVIEW_CHARS) return trimmed;

  return `${trimmed.slice(0, MAX_TEXT_PREVIEW_CHARS)}\n…（已截断，共 ${trimmed.length} 字符）`;
};

const extractFormattedOutput = (
  output: unknown,
): { kind: "text"; text: string } | { kind: "json"; value: unknown } | null => {
  if (output === undefined || output === null) return null;
  if (typeof output === "string") {
    const trimmed = output.trim();
    if (!trimmed) return null;

    return { kind: "text", text: clipPreview(trimmed) };
  }

  return { kind: "json", value: output };
};

export const OrderActionRow = ({ action }: OrderActionRowProps) => {
  const [expanded, setExpanded] = useState(false);
  const inputRecord = asRecord(action.input);
  const commandText =
    action.category === "command"
      ? pickString(inputRecord, ["command", "cmd", "script", "commandLine", "CommandLine"])
      : null;
  const fileContent = action.category === "file" ? pickString(inputRecord, ["content"]) : null;
  const oldSnippet =
    action.category === "file" ? pickString(inputRecord, ["oldText", "old_string"]) : null;
  const newSnippet =
    action.category === "file" ? pickString(inputRecord, ["newText", "new_string"]) : null;
  const formattedOutput = extractFormattedOutput(action.output);
  const sizeTag = formatSizeTag(action);

  const hasCustomInput = Boolean(commandText || fileContent || oldSnippet || newSnippet);
  const hasRawInput =
    !hasCustomInput &&
    action.input !== undefined &&
    action.input !== null &&
    (typeof action.input !== "string" || action.input.trim().length > 0);
  const hasDetails = hasCustomInput || hasRawInput || formattedOutput !== null;

  const handleToggle = () => {
    if (!hasDetails) return;
    setExpanded((current) => !current);
  };

  return (
    <div
      className="border-b border-border/55 last:border-b-0"
      data-category={action.category}
      data-status={action.status}
      data-testid="order-action-row"
    >
      <Button
        unstyled
        aria-expanded={hasDetails ? expanded : undefined}
        className={cn(
          "flex w-full items-center gap-2.5 px-3 py-2 text-left transition-colors",
          hasDetails ? "cursor-pointer hover:bg-surface-2/55" : "cursor-default",
          expanded && "bg-surface-2/45",
        )}
        type="button"
        onClick={handleToggle}
      >
        <span className="w-6 shrink-0 text-right font-mono text-[10px] tabular-nums text-muted-foreground/70">
          {String(action.index).padStart(2, "0")}
        </span>

        {action.status === "running" ? (
          <Loader2 className="size-3.5 shrink-0 animate-spin text-cobalt motion-reduce:animate-none" />
        ) : action.status === "failed" ? (
          <AlertCircle className="size-3.5 shrink-0 text-destructive" />
        ) : (
          <CheckCircle2 className="size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
        )}

        <span
          className={cn(
            "inline-flex shrink-0 items-center rounded border px-1.5 py-0.5 font-mono text-[10px] font-medium leading-none",
            CATEGORY_BADGE_STYLES[action.category],
          )}
        >
          {action.verbLabel}
        </span>

        <span
          className="min-w-0 flex-1 truncate font-mono text-xs text-foreground/95"
          title={action.target}
        >
          {action.target}
        </span>

        {sizeTag ? (
          <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
            {sizeTag}
          </span>
        ) : null}

        {action.status === "failed" ? (
          <span className="shrink-0 rounded bg-destructive/10 px-1.5 py-0.5 text-[10px] font-medium text-destructive">
            失败
          </span>
        ) : null}

        {hasDetails ? (
          <ChevronRight
            className={cn(
              "size-3.5 shrink-0 transition-transform duration-200 ease-out motion-reduce:transition-none",
              expanded ? "rotate-90 text-muted-foreground" : "text-muted-foreground/70",
            )}
          />
        ) : null}
      </Button>

      {hasDetails ? (
        <AnimatedCollapse open={expanded}>
          <div
            className="space-y-2.5 border-t border-border/50 bg-surface-2/30 px-3 py-2.5 pl-11 text-[11px]"
            data-testid="order-action-details"
          >
            {commandText ? (
              <div className="space-y-1">
                <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  执行命令
                </p>
                <pre className="max-h-44 overflow-auto rounded-lg border border-border/70 bg-background px-3 py-2 font-mono text-[11px] leading-5 whitespace-pre-wrap break-words text-foreground">
                  {`$ ${commandText.trim()}`}
                </pre>
              </div>
            ) : null}

            {fileContent ? (
              <div className="space-y-1">
                <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                  写入内容
                </p>
                <pre className="max-h-56 overflow-auto rounded-lg border border-border/70 bg-background px-3 py-2 font-mono text-[11px] leading-5 whitespace-pre-wrap break-words text-foreground/90">
                  {clipPreview(fileContent)}
                </pre>
              </div>
            ) : null}

            {oldSnippet || newSnippet ? (
              <div className="space-y-1.5">
                {oldSnippet ? (
                  <div className="space-y-1">
                    <p className="font-mono text-[10px] font-medium text-destructive">替换前</p>
                    <pre className="max-h-36 overflow-auto rounded-lg border border-destructive/20 bg-destructive/[0.04] px-3 py-2 font-mono text-[11px] leading-5 whitespace-pre-wrap break-words text-foreground/85">
                      {clipPreview(oldSnippet)}
                    </pre>
                  </div>
                ) : null}
                {newSnippet ? (
                  <div className="space-y-1">
                    <p className="font-mono text-[10px] font-medium text-emerald-700 dark:text-emerald-400">
                      替换后
                    </p>
                    <pre className="max-h-36 overflow-auto rounded-lg border border-emerald-500/25 bg-emerald-500/[0.04] px-3 py-2 font-mono text-[11px] leading-5 whitespace-pre-wrap break-words text-foreground/90">
                      {clipPreview(newSnippet)}
                    </pre>
                  </div>
                ) : null}
              </div>
            ) : null}

            {hasRawInput ? (
              <JsonOutputView
                compact
                label="参数"
                maxHeightClassName="max-h-44"
                value={action.input}
              />
            ) : null}

            {formattedOutput ? (
              formattedOutput.kind === "text" ? (
                <div className="space-y-1">
                  <p className="font-mono text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
                    返回结果
                  </p>
                  <pre className="max-h-56 overflow-auto rounded-lg border border-border/70 bg-background px-3 py-2 font-mono text-[11px] leading-5 whitespace-pre-wrap break-words text-foreground/85">
                    {formattedOutput.text}
                  </pre>
                </div>
              ) : (
                <JsonOutputView
                  compact
                  label="返回结果"
                  maxHeightClassName="max-h-56"
                  value={formattedOutput.value}
                />
              )
            ) : null}
          </div>
        </AnimatedCollapse>
      ) : null}
    </div>
  );
};
