"use client";
import { Highlight } from "@animate-ui/react/primitives/effects/highlight";
import { useState, type ReactNode } from "react";

export const SidebarMenuHighlight = ({
  active,
  children,
}: {
  active?: string;
  children: ReactNode;
}) => {
  const [hovered, setHovered] = useState<string | null>(null);

  return (
    <Highlight
      controlledItems
      hover
      className="pointer-events-none rounded-lg bg-sidebar-accent"
      mode="parent"
      transition={{ type: "tween", duration: 0.14, ease: "easeOut" }}
      value={hovered ?? active ?? null}
      onValueChange={setHovered}
    >
      {children}
    </Highlight>
  );
};
