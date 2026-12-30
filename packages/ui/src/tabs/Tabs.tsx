"use client";
import { Tabs as TabsPrimitive } from "@animate-ui/react/primitives/base-ui/tabs";
import { cn } from "../lib/utils";

export function Tabs({ className, ...props }: TabsPrimitive.Root.Props) {
  return (
    <TabsPrimitive.Root
      data-slot="tabs"
      className={cn("flex flex-col gap-2", className)}
      {...props}
    />
  );
}
