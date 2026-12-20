"use client";
import { Select as SelectPrimitive } from "@animate-ui/react/primitives/base-ui/select";
import { cn } from "../lib/utils";

export function SelectValue({ className, ...props }: SelectPrimitive.Value.Props) {
  return (
    <SelectPrimitive.Value
      data-slot="select-value"
      className={cn("flex flex-1 text-left", className)}
      {...props}
    />
  );
}
