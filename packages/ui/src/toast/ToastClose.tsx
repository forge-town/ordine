"use client";
import { Toast as ToastPrimitive } from "@animate-ui/react/primitives/base-ui/toast";
import { XIcon } from "lucide-react";
import { Button } from "../button";
import { cn } from "../lib/utils";

export function ToastClose({ className, children, ...props }: ToastPrimitive.Close.Props) {
  return (
    <ToastPrimitive.Close
      aria-label="Close"
      data-slot="toast-close"
      render={
        <Button
          className={cn(
            "-mt-0.5 -mr-1 size-6 shrink-0 text-muted-foreground hover:text-foreground",
            className,
          )}
          size="icon-sm"
          variant="ghost"
        />
      }
      {...props}
    >
      {children ?? <XIcon className="size-3.5" />}
    </ToastPrimitive.Close>
  );
}
