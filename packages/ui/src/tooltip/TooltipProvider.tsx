"use client";
import { Tooltip as TooltipPrimitive } from "@animate-ui/react/primitives/base-ui/tooltip";

export function TooltipProvider({ delay = 0, ...props }: TooltipPrimitive.Provider.Props) {
  return <TooltipPrimitive.Provider data-slot="tooltip-provider" delay={delay} {...props} />;
}
