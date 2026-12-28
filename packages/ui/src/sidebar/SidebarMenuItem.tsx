"use client";
import * as React from "react";
import { HighlightItem } from "@animate-ui/react/primitives/effects/highlight";
import { cn } from "../lib/utils";

export function SidebarMenuItem({
  className,
  highlightValue,
  ...props
}: React.ComponentProps<"li"> & { highlightValue?: string }) {
  const item = (
    <li
      data-slot="sidebar-menu-item"
      data-sidebar="menu-item"
      className={cn("group/menu-item relative", className)}
      {...props}
    />
  );

  return highlightValue ? (
    <HighlightItem asChild value={highlightValue}>
      {item}
    </HighlightItem>
  ) : (
    item
  );
}
