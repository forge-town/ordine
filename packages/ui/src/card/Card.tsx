import * as React from "react";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "../lib/utils";

export const surfaceCardVariants = cva("rounded-lg bg-surface shadow-none ring-1 ring-border", {
  variants: {
    interactive: {
      true: "transition-[background-color,box-shadow] hover:bg-surface-2/40 hover:ring-border-strong",
      false: null,
    },
  },
  defaultVariants: {
    interactive: false,
  },
});

export type CardProps = React.ComponentProps<"div"> &
  VariantProps<typeof surfaceCardVariants> & {
    size?: "default" | "sm";
    variant?: "default" | "surface";
  };

export function Card({
  className,
  interactive = false,
  size = "default",
  variant = "default",
  ...props
}: CardProps) {
  return (
    <div
      data-slot="card"
      data-size={size}
      data-variant={variant}
      className={cn(
        "group/card flex flex-col gap-4 overflow-hidden py-4 text-sm text-card-foreground has-data-[slot=card-footer]:pb-0 has-[>img:first-child]:pt-0 data-[size=sm]:gap-3 data-[size=sm]:py-3 data-[size=sm]:has-data-[slot=card-footer]:pb-0",
        variant === "surface"
          ? surfaceCardVariants({ interactive })
          : "rounded-xl bg-card ring-1 ring-foreground/10",
        variant === "surface"
          ? "*:[img:first-child]:rounded-t-lg *:[img:last-child]:rounded-b-lg"
          : "*:[img:first-child]:rounded-t-xl *:[img:last-child]:rounded-b-xl",
        className,
      )}
      {...props}
    />
  );
}
