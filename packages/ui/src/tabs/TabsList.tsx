"use client";
import { Tabs as TabsPrimitive } from "@animate-ui/react/primitives/base-ui/tabs";
import { cn } from "../lib/utils";

export function TabsList({ className, ...props }: TabsPrimitive.List.Props) {
  return (
    <TabsPrimitive.List
      data-slot="tabs-list"
      className={cn(
        "relative inline-flex w-fit items-center justify-center gap-0.5 rounded-lg bg-muted p-0.5 text-muted-foreground ring-1 ring-border/60",
        className,
      )}
      {...props}
    />
  );
}
