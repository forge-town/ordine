import { ChevronsUpDown, Workflow } from "lucide-react";

export const DefaultUserFooter = () => (
  <div className="flex items-center gap-2 px-2 py-1.5 text-sm">
    <div className="flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-muted">
      <Workflow className="h-3.5 w-3.5" />
    </div>
    <span className="truncate text-xs font-medium group-data-[state=collapsed]/sidebar:hidden">
      Ordine Desktop
    </span>
    <ChevronsUpDown className="ml-auto h-3.5 w-3.5 shrink-0 text-muted-foreground group-data-[state=collapsed]/sidebar:hidden" />
  </div>
);
