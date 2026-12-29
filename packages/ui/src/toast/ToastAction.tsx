"use client";
import { Toast as ToastPrimitive } from "@animate-ui/react/primitives/base-ui/toast";
import { Button } from "../button";
import { cn } from "../lib/utils";

export function ToastAction({ className, ...props }: ToastPrimitive.Action.Props) {
  return (
    <ToastPrimitive.Action
      data-slot="toast-action"
      render={<Button className={cn("mt-2 h-7 text-xs", className)} size="sm" variant="outline" />}
      {...props}
    />
  );
}
