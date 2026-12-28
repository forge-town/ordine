"use client";
import { Menu as MenuPrimitive } from "@animate-ui/react/primitives/base-ui/menu";

export function DropdownMenuSub({ ...props }: MenuPrimitive.SubmenuRoot.Props) {
  return <MenuPrimitive.SubmenuRoot data-slot="dropdown-menu-sub" {...props} />;
}
