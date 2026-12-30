"use client";
import * as React from "react";
import { cn } from "../lib/utils";
import { Skeleton } from "../skeleton";

export function SidebarMenuSkeleton({
  className,
  showIcon = false,
  width = "72%",
  ...props
}: React.ComponentProps<"div"> & {
  showIcon?: boolean;
  width?: string;
}) {
  return (
    <div
      data-slot="sidebar-menu-skeleton"
      data-sidebar="menu-skeleton"
      className={cn(
        "flex h-8 items-center gap-2 rounded-md px-2 group-data-[collapsible=icon]/sidebar:justify-center group-data-[collapsible=icon]/sidebar:px-0",
        className,
      )}
      {...props}
    >
      {showIcon && (
        <Skeleton className="size-3.5 shrink-0 rounded-sm" data-sidebar="menu-skeleton-icon" />
      )}
      <Skeleton
        className="h-3.5 max-w-(--skeleton-width) flex-1 group-data-[collapsible=icon]/sidebar:hidden"
        data-sidebar="menu-skeleton-text"
        style={
          {
            "--skeleton-width": width,
          } as React.CSSProperties
        }
      />
    </div>
  );
}
