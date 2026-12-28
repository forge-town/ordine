import { Button } from "@repo/ui/button";
import type { ReactNode } from "react";
import { cn } from "@repo/ui/lib/utils";

export type ChipProps = {
  active?: boolean;
  children: ReactNode;
  className?: string;
  count?: number;
  onClick?: () => void;
};

export const Chip = ({ active = false, children, className, count, onClick }: ChipProps) => {
  const handleClick = () => onClick?.();
  const accessibleLabel =
    typeof children === "string" && count !== undefined ? `${children} (${count})` : undefined;
  const content = (
    <>
      {children}
      {count === undefined ? null : (
        <span
          className={cn(
            "rounded-full px-1.5 text-[10px] tabular-nums",
            active ? "bg-background text-foreground" : "bg-surface-2 text-foreground/70",
          )}
        >
          {count}
        </span>
      )}
    </>
  );
  const classes = cn(
    "inline-flex min-h-7 items-center gap-1.5 rounded-full px-3 py-1 text-xs transition-colors",
    active
      ? "bg-foreground text-background"
      : "text-muted-foreground hover:bg-accent hover:text-foreground",
    className,
  );

  if (onClick) {
    return (
      <Button
        unstyled
        aria-label={accessibleLabel}
        aria-pressed={active}
        className={classes}
        type="button"
        onClick={handleClick}
      >
        {content}
      </Button>
    );
  }

  return <span className={classes}>{content}</span>;
};
