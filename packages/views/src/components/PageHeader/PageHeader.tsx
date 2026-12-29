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
      className={buttonVariants({
        className: "-ml-1.5 size-7 rounded-md",
        size: "icon-sm",
        variant: "ghost",
      })}
      href={backTo}
    >
      <ArrowLeft className="size-3.5 text-muted-foreground" />
    </a>
  ) : icon ? (
    <span className="flex size-4 shrink-0 items-center justify-center text-muted-foreground [&_svg]:size-4 [&_svg]:text-muted-foreground">
      {icon}
    </span>
  ) : null;

  if (children) {
    return (
      <div
        className={cn(
          "flex h-[38px] shrink-0 items-center gap-2.5 border-b border-border/70 bg-background px-4 sm:px-7",
          className,
        )}
        data-slot="page-top-bar"
        data-tauri-drag-region=""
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
          "flex h-[38px] shrink-0 items-center gap-2.5 border-b border-border/70 bg-background px-4 sm:px-7",
          className,
        )}
        data-slot="page-top-bar"
        data-tauri-drag-region=""
      >
        {leading}
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="truncate text-[14px] font-semibold leading-none tracking-[-0.015em] text-foreground">
            {title}
          </h1>
        </div>
        {badge}
        {actions ? (
          <div className="ml-auto flex shrink-0 items-center justify-end gap-1.5">{actions}</div>
        ) : null}
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex shrink-0 flex-col items-stretch gap-3 border-b border-border/70 bg-background px-4 py-3 sm:flex-row sm:items-center sm:justify-between sm:px-7",
        className,
      )}
      data-slot="page-top-bar"
      data-tauri-drag-region=""
    >
      <div className="flex min-w-0 items-center gap-2.5">
        {leading}
        <div className="min-w-0">
          {eyebrow ? (
            <div className="mb-0.5 text-[10px] font-medium uppercase tracking-[0.1em] text-muted-foreground">
              {eyebrow}
            </div>
          ) : null}
          <div className="flex min-w-0 items-center gap-2">
            <h1 className="truncate text-[15px] font-semibold leading-tight tracking-[-0.015em] text-foreground">
              {title}
            </h1>
          </div>
          {sub ? (
            <p className="mt-0.5 max-w-xl text-xs leading-relaxed text-muted-foreground">{sub}</p>
          ) : null}
        </div>
      </div>
      <div className="flex shrink-0 flex-wrap items-center justify-end gap-1.5">
        {badge}
        {actions}
      </div>
    </div>
  );
};
