"use client";
import { Toast as ToastPrimitive } from "@animate-ui/react/primitives/base-ui/toast";
import { cn } from "../lib/utils";

export function ToastContent({ className, ...props }: ToastPrimitive.Content.Props) {
  return (
    <ToastPrimitive.Content
      data-slot="toast-content"
      className={cn(
        "flex items-start gap-2.5 transition-opacity data-[behind]:pointer-events-none data-[behind]:opacity-0 data-[expanded]:pointer-events-auto data-[expanded]:opacity-100",
        className,
      )}
      {...props}
    />
  );
}
