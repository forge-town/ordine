import { Skeleton } from "@repo/ui/skeleton";
import { PageLoadingState } from "./PageLoadingState";

export const RouterPendingState = () => (
  <div className="flex h-full flex-col overflow-hidden">
    <div
      className="flex h-[38px] shrink-0 items-center gap-2.5 border-b border-border/70 bg-background px-4 sm:px-7"
      data-slot="page-top-bar"
      data-tauri-drag-region=""
    >
      <Skeleton className="size-4 rounded-sm" />
      <Skeleton className="h-3.5 w-28" />
    </div>
    <PageLoadingState immediate variant="list" />
  </div>
);
