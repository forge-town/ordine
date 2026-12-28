import { Dialog as SheetPrimitive } from "@animate-ui/react/primitives/base-ui/dialog";

export function SheetTrigger({ ...props }: SheetPrimitive.Trigger.Props) {
  return <SheetPrimitive.Trigger data-slot="sheet-trigger" {...props} />;
}
