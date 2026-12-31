import { useId, useMemo, useState } from "react";
import { Switch } from "@repo/ui/switch";
import { cn } from "@repo/ui/lib/utils";
import { CodeBlock } from "../CodeBlock";
import { parseJsonOutput } from "./parseJsonOutput";

export interface JsonOutputViewProps {
  className?: string;
  compact?: boolean;
  defaultFormatted?: boolean;
  label?: string;
  maxHeightClassName?: string;
  value: unknown;
}

export const JsonOutputView = ({
  className,
  compact = false,
  defaultFormatted = true,
  label,
  maxHeightClassName = "max-h-72",
  value,
}: JsonOutputViewProps) => {
  const switchId = useId();
  const [formatted, setFormatted] = useState(defaultFormatted);
  const parsed = useMemo(() => parseJsonOutput(value), [value]);

  const handleFormattedChange = (checked: boolean) => setFormatted(checked);

  if (!parsed.isJson) {
    return (
      <div className={cn("min-w-0", className)}>
        {label ? (
          <p className="mb-1 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
            {label}
          </p>
        ) : null}
        <pre
          className={cn(
            "overflow-auto whitespace-pre-wrap break-words rounded-[3px] bg-background/80 p-2 font-mono text-[11px] leading-relaxed text-foreground/90",
            maxHeightClassName,
          )}
        >
          {parsed.raw}
        </pre>
      </div>
    );
  }

  return (
    <div className={cn("min-w-0 space-y-1.5", className)} data-testid="json-output-view">
      <div className="flex items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-1.5">
          {label ? (
            <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
              {label}
            </span>
          ) : null}
          <span className="rounded border border-border bg-muted px-1.5 py-0.5 font-mono text-[9.5px] font-semibold text-muted-foreground">
            JSON
          </span>
        </div>
        <label
          className="inline-flex cursor-pointer items-center gap-1.5 text-[10.5px] text-muted-foreground select-none hover:text-foreground"
          htmlFor={switchId}
        >
          <span>格式化</span>
          <Switch
            aria-label="格式化 JSON"
            checked={formatted}
            className={compact ? "h-4 w-7 [&_[data-slot=switch-thumb]]:size-3" : undefined}
            data-testid="json-format-switch"
            id={switchId}
            onCheckedChange={handleFormattedChange}
          />
        </label>
      </div>

      {formatted ? (
        <CodeBlock
          code={parsed.formatted}
          defaultWrap={compact}
          language="json"
          maxHeightClassName={maxHeightClassName}
        />
      ) : (
        <pre
          className={cn(
            "overflow-auto whitespace-pre-wrap break-all rounded-lg border border-border bg-surface-2/40 p-2.5 font-mono text-[11px] leading-relaxed text-foreground",
            maxHeightClassName,
          )}
          data-testid="json-raw-output"
        >
          {parsed.raw}
        </pre>
      )}
    </div>
  );
};
