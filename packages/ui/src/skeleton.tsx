import "./skeleton.css";
import { cn } from "./lib/utils";
import type { ComponentPropsWithoutRef } from "react";

function Skeleton({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("relative overflow-hidden rounded-md bg-foreground/[0.065]", className)}
      {...props}
    />
  );
}

export { Skeleton };
