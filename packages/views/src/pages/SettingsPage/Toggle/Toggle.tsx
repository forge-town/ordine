import { Switch } from "@repo/ui/switch";

interface ToggleProps {
  enabled: boolean;
  onToggle: () => void;
  label: string;
}

export const Toggle = ({ enabled, onToggle, label }: ToggleProps) => {
  const handleCheckedChange = () => onToggle();

  return (
    <div className="flex items-center justify-between rounded-lg border border-border bg-surface px-4 py-3">
      <span className="text-sm">{label}</span>
      <Switch aria-label={label} checked={enabled} onCheckedChange={handleCheckedChange} />
    </div>
  );
};
