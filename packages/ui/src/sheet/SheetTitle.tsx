import { Dialog as SheetPrimitive } from "@animate-ui/react/primitives/base-ui/dialog";
import { cn } from "../lib/utils";

export function SheetTitle({ className, ...props }: SheetPrimitive.Title.Props) {
  return (
    <SheetPrimitive.Title
      data-slot="sheet-title"
      className={cn("font-heading text-base font-medium text-foreground", className)}
      {...props}
    />
  );
}
