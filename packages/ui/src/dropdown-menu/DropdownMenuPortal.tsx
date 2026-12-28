"use client";
import { Menu as MenuPrimitive } from "@animate-ui/react/primitives/base-ui/menu";

export function DropdownMenuPortal({ ...props }: MenuPrimitive.Portal.Props) {
  return <MenuPrimitive.Portal data-slot="dropdown-menu-portal" {...props} />;
}
