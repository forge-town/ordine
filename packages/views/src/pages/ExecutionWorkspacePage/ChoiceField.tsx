import { useTranslation } from "react-i18next";
import { useId, type ReactNode } from "react";
import { Label } from "@repo/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";
export const ChoiceField = ({
  label,
  value,
  options,
  onChange,
  disabled = false,
  hint,
}: {
  label: string;
  value: string;
  options: ReadonlyArray<{
    value: string;
    label: string;
    icon?: ReactNode;
    disabled?: boolean;
  }>;
  onChange: (value: string) => void;
  disabled?: boolean;
  hint?: string;
}) => {
  const { t } = useTranslation();

  const id = useId();
  const selectedOption = options.find((option) => option.value === value);
  const handleValueChange: NonNullable<React.ComponentProps<typeof Select>["onValueChange"]> = (
    next,
  ) => {
    if (next !== null) onChange(String(next));
  };

  return (
    <div className="min-w-0 space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Select value={value} onValueChange={handleValueChange}>
        <SelectTrigger className="w-full" disabled={disabled} id={id}>
          <SelectValue>
            {selectedOption ? (
              <span className="flex min-w-0 items-center gap-1.5">
                {selectedOption.icon}
                <span className="truncate">{selectedOption.label}</span>
              </span>
            ) : (
              value || t("executionUi.chooseAnOption")
            )}
          </SelectValue>
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} disabled={option.disabled} value={option.value}>
              <span className="flex min-w-0 items-center gap-1.5">
                {option.icon}
                <span className="truncate">{option.label}</span>
              </span>
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
};
