"use client";
import { Collapsible as CollapsiblePrimitive } from "@animate-ui/react/primitives/base-ui/collapsible";
import { cn } from "../lib/utils";

export function CollapsiblePanel({
  className,
  transition = { duration: 0.2, ease: [0.22, 1, 0.36, 1] },
  exitTransition = { duration: 0.16, ease: [0.4, 0, 1, 1] },
  ...props
}: CollapsiblePrimitive.Panel.Props) {
  return (
    <CollapsiblePrimitive.Panel
      data-slot="collapsible-panel"
      className={cn("overflow-hidden", className)}
      transition={transition}
      exitTransition={exitTransition}
      {...props}
    />
  );
}
