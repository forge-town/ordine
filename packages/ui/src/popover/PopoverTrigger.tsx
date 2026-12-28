"use client";
import { Popover as PopoverPrimitive } from "@animate-ui/react/primitives/base-ui/popover";

export function PopoverTrigger({ ...props }: PopoverPrimitive.Trigger.Props) {
  return <PopoverPrimitive.Trigger data-slot="popover-trigger" {...props} />;
}
