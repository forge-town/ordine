import type { ReactNode } from "react";
import { cn } from "@repo/ui/lib/utils";

export interface AnimatedCollapseProps {
  children: ReactNode;
  className?: string;
  contentClassName?: string;
  open: boolean;
  testId?: string;
}

export const AnimatedCollapse = ({
  children,
  className,
  contentClassName,
  open,
  testId,
}: AnimatedCollapseProps) => (
  <div
    aria-hidden={!open}
    className={cn(
      "grid transition-[grid-template-rows,opacity] duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
      open ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
      className,
    )}
    data-state={open ? "open" : "closed"}
    data-testid={testId}
  >
    <div className={cn("min-h-0 overflow-hidden", !open && "pointer-events-none")}>
      <div
        className={cn(
          "transition-transform duration-200 ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
          open ? "translate-y-0" : "-translate-y-1",
          contentClassName,
        )}
      >
        {children}
      </div>
    </div>
  </div>
);
