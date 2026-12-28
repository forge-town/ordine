import { Dialog as SheetPrimitive } from "@animate-ui/react/primitives/base-ui/dialog";

export function Sheet({ ...props }: SheetPrimitive.Root.Props) {
  return <SheetPrimitive.Root data-slot="sheet" {...props} />;
}
