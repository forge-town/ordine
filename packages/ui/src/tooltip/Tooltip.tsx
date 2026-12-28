"use client";
import { Tooltip as TooltipPrimitive } from "@animate-ui/react/primitives/base-ui/tooltip";

export function Tooltip({ ...props }: TooltipPrimitive.Root.Props) {
  return <TooltipPrimitive.Root data-slot="tooltip" {...props} />;
}
