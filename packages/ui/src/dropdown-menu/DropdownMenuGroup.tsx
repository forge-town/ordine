"use client";
import { Menu as MenuPrimitive } from "@animate-ui/react/primitives/base-ui/menu";

export function DropdownMenuGroup({ ...props }: MenuPrimitive.Group.Props) {
  return <MenuPrimitive.Group data-slot="dropdown-menu-group" {...props} />;
}
