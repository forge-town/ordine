"use client";
import { Menu as MenuPrimitive } from "@animate-ui/react/primitives/base-ui/menu";
import { cn } from "../lib/utils";

export function DropdownMenuSeparator({ className, ...props }: MenuPrimitive.Separator.Props) {
  return (
    <MenuPrimitive.Separator
      data-slot="dropdown-menu-separator"
      className={cn("-mx-1 my-1 h-px bg-border", className)}
      {...props}
    />
  );
}
