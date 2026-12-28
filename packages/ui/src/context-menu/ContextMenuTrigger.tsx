"use client";
import { ContextMenu as ContextMenuPrimitive } from "@animate-ui/react/primitives/base-ui/context-menu";
import { cn } from "../lib/utils";

export function ContextMenuTrigger({ className, ...props }: ContextMenuPrimitive.Trigger.Props) {
  return (
    <ContextMenuPrimitive.Trigger
      data-slot="context-menu-trigger"
      className={cn("select-none", className)}
      {...props}
    />
  );
}
