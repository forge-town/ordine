"use client";
import { Toast as ToastPrimitive } from "@animate-ui/react/primitives/base-ui/toast";
import { cn } from "../lib/utils";

export function ToastDescription({ className, ...props }: ToastPrimitive.Description.Props) {
  return (
    <ToastPrimitive.Description
      data-slot="toast-description"
      className={cn("mt-0.5 break-words text-xs leading-4 text-muted-foreground", className)}
      {...props}
    />
  );
}
