import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { cn } from "@repo/ui/lib/utils";
import { buttonVariants } from "@repo/ui/button";

export type PageHeaderProps = {
  actions?: ReactNode;
  backTo?: string;
  badge?: ReactNode;
  children?: ReactNode;
  className?: string;
  eyebrow?: ReactNode;
  icon?: ReactNode;
  sub?: ReactNode;
  title: string;
};

export const PageHeader = ({
  actions,
  backTo,
  badge,
  children,
  className,
  eyebrow,
  icon,
  sub,
  title,
}: PageHeaderProps) => {
  const leading = backTo ? (
    <a
      className={buttonVariants({ className: "h-8 w-8", size: "icon", variant: "ghost" })}
      href={backTo}
    >
      <ArrowLeft className="h-4 w-4 text-muted-foreground" />
    </a>
  ) : icon ? (
    <span className="flex size-5 shrink-0 items-center justify-center text-muted-foreground [&_svg]:size-[18px] [&_svg]:text-muted-foreground">
      {icon}
    </span>
  ) : null;

  if (children) {
    return (
      <div
        className={cn(
          "flex h-14 shrink-0 items-center gap-3 border-b border-border bg-background px-6",
          className,
        )}
      >
        {leading}
        {children}
      </div>
    );
  }

  if (!eyebrow && !sub) {
    return (
      <div
        className={cn(
          "flex min-h-16 shrink-0 flex-wrap items-center gap-x-3 gap-y-2 border-b border-border bg-background px-4 py-3 sm:px-7",
          className,
        )}
      >
        {leading}
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate text-[21px] font-semibold tracking-[-0.02em] text-foreground">
            {title}
          </h1>
        </div>
        {badge}
        {actions ? (
          <div className="ml-auto flex max-w-full flex-wrap items-center justify-end gap-2">
            {actions}
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex shrink-0 flex-col items-stretch gap-4 border-b border-border bg-background px-4 pb-4 pt-4 sm:min-h-[6.75rem] sm:flex-row sm:items-start sm:justify-between sm:px-7 sm:pt-6",
        className,
      )}
    >
      <div className="flex min-w-0 items-start gap-3">
        {leading}
        <div className="min-w-0">
          {eyebrow ? (
            <div className="mb-1 text-[10.5px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              {eyebrow}
            </div>
          ) : null}
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-[21px] font-semibold leading-tight tracking-[-0.02em] text-foreground">
              {title}
            </h1>
          </div>
          {sub ? (
            <p className="mt-1 max-w-xl text-[12.5px] leading-relaxed text-muted-foreground">
              {sub}
            </p>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-2">
        {badge}
        {actions}
      </div>
    </div>
  );
};
