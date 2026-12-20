"use client";
import type { ComponentProps } from "react";
import { Select } from "./Select";
import { SelectContent } from "./SelectContent";
import { SelectItem } from "./SelectItem";
import { SelectTrigger } from "./SelectTrigger";
import { SelectValue } from "./SelectValue";

type ChoiceSelectProps<T extends string> = Pick<
  ComponentProps<typeof SelectTrigger>,
  "className" | "aria-label" | "onClick" | "onPointerDown"
> & {
  value: T;
  disabled?: boolean;
  options: { value: T; label: string }[];
  onValueChange: (value: T) => void;
};

export const ChoiceSelect = <T extends string>({
  value,
  options,
  onValueChange,
  disabled,
  ...trigger
}: ChoiceSelectProps<T>) => (
  <Select
    items={options}
    value={value}
    disabled={disabled}
    onValueChange={(next) => {
      if (next !== null) onValueChange(next);
    }}
  >
    <SelectTrigger {...trigger} data-value={value}>
      <SelectValue />
    </SelectTrigger>
    <SelectContent>
      {options.map((option) => (
        <SelectItem key={option.value} value={option.value}>
          {option.label}
        </SelectItem>
      ))}
    </SelectContent>
  </Select>
);
