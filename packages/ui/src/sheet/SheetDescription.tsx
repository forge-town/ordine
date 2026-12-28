import { Dialog as SheetPrimitive } from "@animate-ui/react/primitives/base-ui/dialog";
import { cn } from "../lib/utils";

export function SheetDescription({ className, ...props }: SheetPrimitive.Description.Props) {
  return (
    <SheetPrimitive.Description
      data-slot="sheet-description"
      className={cn("text-sm text-muted-foreground", className)}
      {...props}
    />
  );
}
