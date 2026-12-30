import { Input } from "@repo/ui/input";
import { cn } from "@repo/ui/lib/utils";
import type { NodeRunStatus } from "@repo/schemas";
import { memo, useState } from "react";
import { useTranslation } from "react-i18next";
import { themeMap, type NodeTheme } from "./nodeCardTheme";

export type NodeCardVariant = "default" | "trigger" | "terminal" | "operation" | "resource";

export interface NodeCardFrameProps {
  selected?: boolean;
  theme: NodeTheme;
  variant?: NodeCardVariant;
  icon: React.ElementType;
  label: string;
  detail?: string;
  compact?: boolean;
  summary?: React.ReactNode;
  headerRight?: React.ReactNode;
  children?: React.ReactNode;
  bodyClassName?: string;
  description?: string;
  onLabelChange?: (value: string) => void;
  runStatus?: NodeRunStatus;
  dimmed?: boolean;
}

const handleMouseDown = (e: React.MouseEvent) => e.stopPropagation();

const cardShapeByVariant: Record<NodeCardVariant, string> = {
  default: "rounded-xl",
  resource: "rounded-xl",
  operation: "rounded-2xl",
  trigger: "rounded-l-[26px] rounded-r-xl",
  terminal: "rounded-l-xl rounded-r-[26px]",
};

const iconShapeByVariant: Record<NodeCardVariant, string> = {
  default: "size-7 rounded-lg",
  resource: "size-7 rounded-lg",
  operation: "size-7.5 rounded-[10px]",
  trigger: "size-7.5 rounded-full",
  terminal: "size-7.5 rounded-full",
};

export const NodeCardFrame = memo(
  ({
    selected,
    theme,
    variant = "default",
    icon: Icon,
    label,
    detail,
    compact = false,
    summary,
    headerRight,
    children,
    bodyClassName,
    description,
    onLabelChange,
    runStatus,
    dimmed,
  }: NodeCardFrameProps) => {
    const themeStyles = themeMap[theme];
    const { t: translate } = useTranslation();
    const normalizedStatus = runStatus ?? "idle";
    const isRunning = normalizedStatus === "running" || normalizedStatus === "retrying";
    const statusLabel = translate(`workspace.canvas.nodes.status.${normalizedStatus}`, {
      defaultValue: normalizedStatus,
    });
    const [isLabelEditing, setIsLabelEditing] = useState(false);
    const handleChange = onLabelChange
      ? (e: React.ChangeEvent<HTMLInputElement>) => onLabelChange(e.target.value)
      : undefined;
    const handleLabelClick = () => setIsLabelEditing(true);
    const handleLabelFocus = () => setIsLabelEditing(true);
    const handleLabelBlur = () => setIsLabelEditing(false);

    const trimmedDescription = description?.trim();
    const showDescription = Boolean(trimmedDescription && trimmedDescription !== label.trim());
    const showCompactSummary = compact && Boolean(summary);
    const hasExpandedBody = !compact && Boolean(detail || children || isRunning);
    const isLifecycle = variant === "trigger" || variant === "terminal";

    return (
      <div
        className={cn(
          "relative overflow-hidden bg-surface ring-1 ring-border transition-colors duration-150",
          cardShapeByVariant[variant],
          selected && "ring-2 ring-foreground/65",
          !selected && normalizedStatus === "failed" && "ring-destructive/55",
          !selected && isRunning && "ring-foreground/50",
          !selected && normalizedStatus !== "failed" && !isRunning && "hover:ring-border-strong",
          dimmed && "opacity-45",
        )}
        data-node-variant={variant}
        data-slot="card"
        data-testid="canvas-v2-node-card"
      >
        <div
          className={cn(
            "flex items-center gap-2.5",
            isLifecycle ? "px-3 py-2.5" : "px-3 py-2.5",
            hasExpandedBody && "border-b border-border/60",
          )}
          data-slot="card-header"
        >
          <div
            className={cn(
              "flex shrink-0 items-center justify-center",
              iconShapeByVariant[variant],
              themeStyles.iconBg,
              themeStyles.iconColor,
            )}
          >
            <Icon className="size-3.5" />
          </div>
          <div className="min-w-0 flex-1">
            {handleChange ? (
              <span className="relative inline-block max-w-full min-w-0 overflow-hidden align-top">
                <span
                  aria-hidden="true"
                  className={cn(
                    "invisible block max-w-full truncate whitespace-pre font-semibold leading-snug tracking-[-0.01em]",
                    variant === "operation" ? "text-[12.5px]" : "text-[12px]",
                  )}
                >
                  {label || " "}
                </span>
                <Input
                  unstyled
                  aria-label={translate("canvas.nodeLabel")}
                  className={cn(
                    "nodrag nopan absolute inset-0 h-full w-full min-w-0 max-w-full truncate border-0 bg-transparent p-0 font-semibold leading-snug tracking-[-0.01em] text-foreground focus:outline-none",
                    variant === "operation" ? "text-[12.5px]" : "text-[12px]",
                    isLabelEditing ? "select-text" : "cursor-inherit select-none",
                  )}
                  name="nodeLabel"
                  readOnly={!isLabelEditing}
                  value={label}
                  onBlur={handleLabelBlur}
                  onChange={handleChange}
                  onClick={handleLabelClick}
                  onFocus={handleLabelFocus}
                  onMouseDown={handleMouseDown}
                />
              </span>
            ) : (
              <div
                className={cn(
                  "truncate font-semibold leading-snug tracking-[-0.01em] text-foreground",
                  variant === "operation" ? "text-[12.5px]" : "text-[12px]",
                )}
                data-slot="card-title"
              >
                {label}
              </div>
            )}
            {showDescription && (
              <div
                className="mt-0.5 truncate text-[10.5px] leading-tight text-muted-foreground"
                data-slot="card-description"
              >
                {trimmedDescription}
              </div>
            )}
          </div>
          {headerRight && (
            <div className="shrink-0" data-slot="card-action">
              {headerRight}
            </div>
          )}
        </div>

        {showCompactSummary && (
          <div
            className={cn("px-2.5 pb-2.5 pt-0", variant === "trigger" && "pl-3.5")}
            data-slot="card-summary"
          >
            {summary}
          </div>
        )}

        {hasExpandedBody && (
          <div className={cn("space-y-1.5 px-2.5 py-2", bodyClassName)} data-slot="card-content">
            {detail ? (
              <div className="flex min-w-0 items-center gap-1.5 text-[10.5px] text-muted-foreground">
                <span className="inline-block h-1.5 w-1.5 shrink-0 rounded-full bg-foreground/55" />
                <span className="truncate">{detail}</span>
              </div>
            ) : null}
            {isRunning ? (
              <div className="space-y-1 pt-0.5">
                <div className="h-1 overflow-hidden rounded-full bg-surface-2">
                  <div
                    className={cn(
                      "h-1 w-full animate-pulse rounded-full",
                      normalizedStatus === "retrying" ? "bg-warning" : "bg-foreground",
                    )}
                  />
                </div>
                <div className="truncate text-[10px] text-foreground/70">{statusLabel}</div>
              </div>
            ) : null}
            {children}
          </div>
        )}

        {compact && isRunning ? (
          <div
            aria-label={statusLabel}
            className="h-0.5 w-full overflow-hidden bg-surface-2"
            data-slot="card-progress"
          >
            <div
              className={cn(
                "h-full w-full animate-pulse",
                normalizedStatus === "retrying" ? "bg-warning" : "bg-foreground",
              )}
            />
          </div>
        ) : null}
      </div>
    );
  },
);
NodeCardFrame.displayName = "NodeCardFrame";
