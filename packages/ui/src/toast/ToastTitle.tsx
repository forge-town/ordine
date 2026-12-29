"use client";
import { Toast as ToastPrimitive } from "@animate-ui/react/primitives/base-ui/toast";
import { cn } from "../lib/utils";

export function ToastTitle({ className, ...props }: ToastPrimitive.Title.Props) {
  return (
    <ToastPrimitive.Title
      data-slot="toast-title"
      className={cn("text-[13px] font-medium leading-5 text-foreground", className)}
      {...props}
    />
  );
}
