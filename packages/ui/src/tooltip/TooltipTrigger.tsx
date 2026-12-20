"use client";
import { Tooltip as TooltipPrimitive } from "@animate-ui/react/primitives/base-ui/tooltip";

export function TooltipTrigger({ ...props }: TooltipPrimitive.Trigger.Props) {
  return <TooltipPrimitive.Trigger data-slot="tooltip-trigger" {...props} />;
}
