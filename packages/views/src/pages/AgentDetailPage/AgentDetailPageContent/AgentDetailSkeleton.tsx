import { Separator } from "@repo/ui/separator";
import { Skeleton } from "@repo/ui/skeleton";
import { surfaceCardVariants } from "@repo/ui/card";
import { cn } from "@repo/ui/lib/utils";

export const AgentDetailSkeleton = () => (
  <div
    className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-7"
    data-slot="page-loading-state"
  >
    <div className="grid gap-5 md:grid-cols-[320px_minmax(0,1fr)]">
      <div className={cn(surfaceCardVariants(), "flex flex-col gap-4 p-5")}>
        <div className="flex flex-col items-center gap-3 pb-2">
          <Skeleton className="size-14 rounded-xl" />
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-48 max-w-full" />
        </div>
        <Separator />
        <div className="space-y-3 py-1">
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-3 w-20" />
            <Skeleton className="h-5 w-16 rounded-full" />
          </div>
          <div className="flex items-center justify-between gap-2">
            <Skeleton className="h-3 w-16" />
            <Skeleton className="h-5 w-20 rounded-full" />
          </div>
        </div>
        <Separator />
        <div className="space-y-2">
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-4/5" />
        </div>
      </div>

      <div className={cn(surfaceCardVariants(), "overflow-hidden")}>
        <div className="flex items-center gap-2 border-b border-border px-4 py-2.5">
          <Skeleton className="h-6 w-20 rounded-md" />
          <Skeleton className="h-6 w-20 rounded-md" />
          <Skeleton className="h-6 w-20 rounded-md" />
        </div>
        <div className="space-y-3 p-5">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-11/12" />
          <Skeleton className="h-28 w-full rounded-lg" />
        </div>
      </div>
    </div>
  </div>
);
