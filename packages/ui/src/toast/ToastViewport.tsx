"use client";
import { Toast as ToastPrimitive } from "@animate-ui/react/primitives/base-ui/toast";
import { cn } from "../lib/utils";

export function ToastViewport({ className, ...props }: ToastPrimitive.Viewport.Props) {
  return (
    <ToastPrimitive.Portal>
      <ToastPrimitive.Viewport
        data-slot="toast-viewport"
        className={cn(
          "fixed right-4 bottom-4 z-50 flex w-[360px] max-w-[calc(100vw-2rem)] flex-col outline-none",
          className,
        )}
        {...props}
      />
    </ToastPrimitive.Portal>
  );
}
