import { Skeleton } from "@repo/ui/skeleton";
import { surfaceCardVariants } from "@repo/ui/card";
import { cn } from "@repo/ui/lib/utils";

export const AgentDetailSkeleton = () => (
  <div className="flex-1 p-6">
    <div className="grid gap-6 md:grid-cols-[320px_minmax(0,1fr)]">
      <div className={cn(surfaceCardVariants(), "space-y-4 p-5")}>
        <Skeleton className="mx-auto h-12 w-12 rounded-lg" />
        <Skeleton className="h-5 w-32" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-24" />
      </div>
      <div className={surfaceCardVariants()}>
        <Skeleton className="h-10 w-full" />
        <Skeleton className="m-4 h-40 w-full" />
      </div>
    </div>
  </div>
);
