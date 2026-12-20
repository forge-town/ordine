"use client";
import { Menu as MenuPrimitive } from "@animate-ui/react/primitives/base-ui/menu";

export function DropdownMenuTrigger({ ...props }: MenuPrimitive.Trigger.Props) {
  return <MenuPrimitive.Trigger data-slot="dropdown-menu-trigger" {...props} />;
}
