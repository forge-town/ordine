import { Dialog as SheetPrimitive } from "@animate-ui/react/primitives/base-ui/dialog";

export function SheetClose({ ...props }: SheetPrimitive.Close.Props) {
  return <SheetPrimitive.Close data-slot="sheet-close" {...props} />;
}
