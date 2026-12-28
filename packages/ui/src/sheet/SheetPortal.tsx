import { Dialog as SheetPrimitive } from "@animate-ui/react/primitives/base-ui/dialog";

export function SheetPortal({ ...props }: SheetPrimitive.Portal.Props) {
  return <SheetPrimitive.Portal data-slot="sheet-portal" {...props} />;
}
