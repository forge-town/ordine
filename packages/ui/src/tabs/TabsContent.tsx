"use client";
import { Tabs as TabsPrimitive } from "@animate-ui/react/primitives/base-ui/tabs";
import { cn } from "../lib/utils";

export function TabsContent({ className, ...props }: TabsPrimitive.Panel.Props) {
  return (
    <TabsPrimitive.Panel
      data-slot="tabs-content"
      className={cn("outline-none", className)}
      {...props}
    />
  );
}
