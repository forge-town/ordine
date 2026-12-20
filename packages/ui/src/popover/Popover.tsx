"use client";
import { Popover as PopoverPrimitive } from "@animate-ui/react/primitives/base-ui/popover";

export function Popover({ ...props }: PopoverPrimitive.Root.Props) {
  return <PopoverPrimitive.Root data-slot="popover" {...props} />;
}
