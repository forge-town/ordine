"use client";
import { Dialog as DialogPrimitive } from "@animate-ui/react/primitives/base-ui/dialog";

export function DialogPortal({ ...props }: DialogPrimitive.Portal.Props) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...props} />;
}
