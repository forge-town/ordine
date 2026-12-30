import { Switch } from "@repo/ui/switch";

export const ToggleField = ({
  label,
  checked,
  onChange,
  disabled = false,
}: {
  label: string;
  checked: boolean;
  onChange: (value: boolean) => void;
  disabled?: boolean;
}) => {
  const handleCheckedChange = (next: boolean) => onChange(next);

  return (
    <div className="inline-flex items-center gap-2 rounded-lg border border-border bg-background px-2.5 py-1.5">
      <Switch
        aria-label={label}
        checked={checked}
        disabled={disabled}
        onCheckedChange={handleCheckedChange}
      />
      <span className="text-xs font-medium text-foreground">{label}</span>
    </div>
  );
};
