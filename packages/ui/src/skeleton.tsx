import "./skeleton.css";
import { cn } from "./lib/utils";
import type { ComponentPropsWithoutRef } from "react";

function Skeleton({ className, ...props }: ComponentPropsWithoutRef<"div">) {
  return (
    <div
      data-slot="skeleton"
      className={cn("rounded-md bg-foreground/[0.1] dark:bg-foreground/[0.12]", className)}
      {...props}
    />
  );
}

export { Skeleton };
