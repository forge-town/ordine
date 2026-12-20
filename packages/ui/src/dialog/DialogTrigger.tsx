"use client";
import { Dialog as DialogPrimitive } from "@animate-ui/react/primitives/base-ui/dialog";

export function DialogTrigger({ ...props }: DialogPrimitive.Trigger.Props) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...props} />;
}
