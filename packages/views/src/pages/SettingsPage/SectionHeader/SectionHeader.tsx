import type { ReactNode } from "react";
import { Separator } from "@repo/ui/separator";

interface SectionHeaderProps {
  action?: ReactNode;
  title: string;
  description: string;
}

export const SectionHeader = ({ action, title, description }: SectionHeaderProps) => (
  <div className="pb-4">
    <div className="flex items-start justify-between gap-4">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold">{title}</h2>
        <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
    <Separator className="mt-3" />
  </div>
);
