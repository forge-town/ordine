"use client";
import { Dialog as DialogPrimitive } from "@animate-ui/react/primitives/base-ui/dialog";

export function Dialog({ ...props }: DialogPrimitive.Root.Props) {
  return <DialogPrimitive.Root data-slot="dialog" {...props} />;
}
