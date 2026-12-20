"use client";
import { Select as SelectPrimitive } from "@animate-ui/react/primitives/base-ui/select";
import { cn } from "../lib/utils";

export function SelectGroup({ className, ...props }: SelectPrimitive.Group.Props) {
  return (
    <SelectPrimitive.Group
      data-slot="select-group"
      className={cn("scroll-my-1 p-1", className)}
      {...props}
    />
  );
}
