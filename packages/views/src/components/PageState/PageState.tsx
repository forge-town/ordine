import type { ReactNode } from "react";
import { surfaceCardVariants } from "@repo/ui/card";
import { cn } from "@repo/ui/lib/utils";

export type PageStateProps = {
  action?: ReactNode;
  className?: string;
  description?: ReactNode;
  icon?: ReactNode;
  title: ReactNode;
};

export const PageState = ({ action, className, description, icon, title }: PageStateProps) => (
  <div
    className={cn(
      surfaceCardVariants(),
      "canvas-grid flex min-h-[340px] flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-border-strong/75 bg-surface-2/35 px-6 py-12 text-center shadow-none ring-0 ring-border",
      className,
    )}
    data-testid="page-state"
  >
    <div className="max-w-sm">
      {icon ? (
        <div className="mx-auto flex size-13 items-center justify-center rounded-2xl border border-border bg-surface text-foreground/75 [&_svg]:size-5">
          {icon}
        </div>
      ) : null}
      <p className="mt-4 text-[15px] font-semibold tracking-[-0.015em] text-foreground">{title}</p>
      {description ? (
        <p className="mt-1.5 text-[13px] leading-relaxed text-pretty text-muted-foreground">
          {description}
        </p>
      ) : null}
      {action ? <div className="mt-5 flex justify-center">{action}</div> : null}
    </div>
  </div>
);
