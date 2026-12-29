import { Button } from "@repo/ui/button";
import { cn } from "@repo/ui/lib/utils";

export type ServerOptionToggleProps = {
  checked: boolean;
  description: string;
  disabled: boolean;
  onToggle: () => void;
  title: string;
};

export const ServerOptionToggle = ({
  checked,
  description,
  disabled,
  onToggle: handleToggle,
  title,
}: ServerOptionToggleProps) => (
  <Button
    unstyled
    aria-pressed={checked}
    className={cn(
      "flex w-full items-center justify-between gap-4 px-3.5 py-3 text-left transition-colors outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-ring",
      disabled ? "cursor-not-allowed opacity-55" : "cursor-pointer hover:bg-surface-3/45",
    )}
    disabled={disabled}
    type="button"
    onClick={handleToggle}
  >
    <div className="min-w-0 space-y-0.5">
      <div className="text-[13px] font-medium leading-snug text-foreground">{title}</div>
      <p className="text-xs leading-relaxed text-pretty text-muted-foreground">{description}</p>
    </div>
    <span
      aria-hidden="true"
      className={cn(
        "relative inline-flex h-5 w-9 shrink-0 items-center rounded-full border transition-colors duration-200",
        checked
          ? "border-primary bg-primary"
          : "border-border-strong/70 bg-surface-3 dark:bg-surface-3",
      )}
    >
      <span
        className={cn(
          "inline-block size-3.5 rounded-full bg-surface shadow-xs transition-transform duration-200",
          checked ? "translate-x-[17px] bg-primary-foreground" : "translate-x-[3px]",
        )}
      />
    </span>
  </Button>
);
