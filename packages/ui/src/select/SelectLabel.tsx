"use client";
import { Select as SelectPrimitive } from "@animate-ui/react/primitives/base-ui/select";
import { cn } from "../lib/utils";

export function SelectLabel({ className, ...props }: SelectPrimitive.GroupLabel.Props) {
  return (
    <SelectPrimitive.GroupLabel
      data-slot="select-label"
      className={cn("px-1.5 py-1 text-xs text-muted-foreground", className)}
      {...props}
    />
  );
}
