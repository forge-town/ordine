import { useMemo, useState } from "react";
import { Check, Copy, WrapText } from "lucide-react";
import { ResultAsync } from "neverthrow";
import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";
import { tokenizeCode, type CodeTokenKind } from "./tokenizeCode";

const TOKEN_CLASS: Record<CodeTokenKind, string> = {
  plain: "text-foreground",
  keyword: "font-medium text-indigo-600 dark:text-indigo-400",
  string: "text-emerald-700 dark:text-emerald-400",
  comment: "italic text-muted-foreground/75",
  number: "text-amber-700 dark:text-amber-400",
  function: "text-sky-700 dark:text-sky-400",
  operator: "text-muted-foreground",
  property: "text-cyan-700 dark:text-cyan-300",
};

export interface CodeBlockProps {
  className?: string;
  code: string;
  defaultWrap?: boolean;
  language?: string | null;
  maxHeightClassName?: string;
  title?: string;
}

export const CodeBlock = ({
  className,
  code,
  defaultWrap = false,
  language,
  maxHeightClassName = "max-h-[28rem]",
  title,
}: CodeBlockProps) => {
  const [wrapped, setWrapped] = useState(defaultWrap);
  const [copied, setCopied] = useState(false);

  const lines = useMemo(() => tokenizeCode(code, language), [code, language]);
  const displayLang = (language ?? "text").trim().toUpperCase() || "TEXT";

  const handleToggleWrap = () => setWrapped((current) => !current);
  const handleCopy = () => {
    const write = navigator.clipboard?.writeText(code);
    if (!write) return;
    void ResultAsync.fromPromise(write, () => undefined).map(() => {
      setCopied(true);
      globalThis.setTimeout(() => setCopied(false), 1800);
    });
  };

  return (
    <div
      className={cn(
        "min-w-0 max-w-full overflow-hidden rounded-lg border border-border bg-surface-2/60",
        className,
      )}
      data-slot="code-block"
      data-testid="code-block"
    >
      <div className="flex items-center justify-between gap-2 border-b border-border/80 bg-muted/60 px-3 py-1.5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="rounded border border-border/80 bg-background px-1.5 py-0.5 font-mono text-[10px] font-semibold tracking-wider text-foreground">
            {displayLang}
          </span>
          {title ? (
            <span className="truncate font-mono text-[11px] text-muted-foreground">{title}</span>
          ) : null}
          <span className="shrink-0 font-mono text-[10px] tabular-nums text-muted-foreground">
            {lines.length} 行
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <Button
            aria-label={wrapped ? "取消自动换行" : "自动换行"}
            aria-pressed={wrapped}
            className={cn("h-6 gap-1 px-2 text-[11px]", wrapped && "bg-background text-foreground")}
            size="xs"
            type="button"
            variant="ghost"
            onClick={handleToggleWrap}
          >
            <WrapText className="size-3" />
            <span>换行</span>
          </Button>
          <Button
            aria-label="复制代码"
            className="h-6 gap-1 px-2 text-[11px]"
            size="xs"
            type="button"
            variant="ghost"
            onClick={handleCopy}
          >
            {copied ? (
              <>
                <Check className="size-3 text-success" />
                <span>已复制</span>
              </>
            ) : (
              <>
                <Copy className="size-3" />
                <span>复制</span>
              </>
            )}
          </Button>
        </div>
      </div>

      <div
        className={cn(
          "min-w-0 max-w-full overflow-auto bg-background/85 font-mono text-xs leading-5",
          maxHeightClassName,
        )}
      >
        <div className="table w-full min-w-0 py-2.5">
          {lines.map((tokens, lineIndex) => (
            <div key={lineIndex} className="table-row hover:bg-muted/35">
              <span
                aria-hidden="true"
                className="table-cell w-10 select-none border-r border-border/50 pr-2.5 pl-3 text-right text-[11px] tabular-nums text-muted-foreground/60"
              >
                {lineIndex + 1}
              </span>
              <code
                className={cn(
                  "table-cell pl-3.5 pr-4",
                  wrapped ? "whitespace-pre-wrap break-all" : "whitespace-pre",
                )}
              >
                {tokens.length === 1 && tokens[0]?.value === ""
                  ? "\n"
                  : tokens.map((token, tokenIndex) => (
                      <span
                        key={tokenIndex}
                        className={TOKEN_CLASS[token.kind]}
                        data-token={token.kind}
                      >
                        {token.value}
                      </span>
                    ))}
              </code>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
