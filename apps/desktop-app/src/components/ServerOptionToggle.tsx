import { Switch } from "@repo/ui/switch";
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
}: ServerOptionToggleProps) => {
  const handleCheckedChange = () => {
    if (!disabled) handleToggle();
  };

  return (
    <div
      className={cn(
        "flex w-full items-center justify-between gap-4 px-3.5 py-3 text-left transition-colors",
        disabled ? "opacity-55" : "hover:bg-surface-3/45",
      )}
    >
      <div className="min-w-0 space-y-0.5">
        <div className="text-[13px] font-medium leading-snug text-foreground">{title}</div>
        <p className="text-xs leading-relaxed text-pretty text-muted-foreground">{description}</p>
      </div>
      <Switch
        aria-label={title}
        checked={checked}
        disabled={disabled}
        onCheckedChange={handleCheckedChange}
      />
    </div>
  );
};
