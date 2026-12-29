"use client";
import { Toast as ToastPrimitive } from "@animate-ui/react/primitives/base-ui/toast";
import { cn } from "../lib/utils";

export function ToastRoot({ className, ...props }: ToastPrimitive.Root.Props) {
  return (
    <ToastPrimitive.Root
      data-slot="toast-root"
      className={cn(
        "group/toast absolute right-0 bottom-0 w-full select-none overflow-hidden rounded-xl border border-border bg-popover px-3.5 py-3 text-popover-foreground shadow-none outline-none z-[calc(1000-var(--toast-index,0))] h-[var(--toast-height)] data-[expanded]:h-[var(--toast-height)] data-[limited]:pointer-events-none",
        className,
      )}
      {...props}
    />
  );
}
