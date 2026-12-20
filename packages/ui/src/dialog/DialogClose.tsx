"use client";
import { Dialog as DialogPrimitive } from "@animate-ui/react/primitives/base-ui/dialog";

export function DialogClose({ ...props }: DialogPrimitive.Close.Props) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...props} />;
}
