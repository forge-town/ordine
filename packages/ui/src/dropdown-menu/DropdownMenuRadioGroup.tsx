"use client";
import { Menu as MenuPrimitive } from "@animate-ui/react/primitives/base-ui/menu";

export function DropdownMenuRadioGroup({ ...props }: MenuPrimitive.RadioGroup.Props) {
  return <MenuPrimitive.RadioGroup data-slot="dropdown-menu-radio-group" {...props} />;
}
