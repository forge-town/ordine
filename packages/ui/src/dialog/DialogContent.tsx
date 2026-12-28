"use client";
import { Dialog as DialogPrimitive } from "@animate-ui/react/primitives/base-ui/dialog";
import { cn } from "../lib/utils";
import { Button } from "../button";
import { XIcon } from "lucide-react";
import { DialogPortal } from "./DialogPortal";
import { DialogOverlay } from "./DialogOverlay";

export function DialogContent({
  className,
  children,
  showCloseButton = true,
  quick = false,
  ...props
}: DialogPrimitive.Popup.Props & {
  showCloseButton?: boolean;
  quick?: boolean;
}) {
  const timing = quick
    ? {
        transition: { type: "tween" as const, duration: 0.13, ease: "easeOut" as const },
        exitTransition: { type: "tween" as const, duration: 0.09, ease: "easeIn" as const },
      }
    : {};

  return (
    <DialogPortal>
      <DialogOverlay
        {...timing}
        className={quick ? "supports-backdrop-filter:backdrop-blur-none" : undefined}
      />
      <DialogPrimitive.Popup
        {...timing}
        data-slot="dialog-content"
        className={cn(
          "fixed top-1/2 left-1/2 z-50 grid w-full max-w-[calc(100%-2rem)] -translate-x-1/2 -translate-y-1/2 gap-4 rounded-xl bg-popover p-4 text-sm text-popover-foreground ring-1 ring-foreground/10 outline-none sm:max-w-sm",
          className,
        )}
        {...props}
      >
        {children}
        {showCloseButton && (
          <DialogPrimitive.Close
            data-slot="dialog-close"
            render={<Button variant="ghost" className="absolute top-2 right-2" size="icon-sm" />}
          >
            <XIcon />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Popup>
    </DialogPortal>
  );
}
