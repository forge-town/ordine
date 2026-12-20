"use client";
import { Select as SelectPrimitive } from "@animate-ui/react/primitives/base-ui/select";
import { cn } from "../lib/utils";

export function SelectSeparator({ className, ...props }: SelectPrimitive.Separator.Props) {
  return (
    <SelectPrimitive.Separator
      data-slot="select-separator"
      className={cn("pointer-events-none -mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  );
}
