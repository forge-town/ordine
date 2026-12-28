import { useHydrated } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { surfaceCardVariants } from "@repo/ui/card";
import { Skeleton } from "@repo/ui/skeleton";
import { cn } from "@repo/ui/lib/utils";

const LIST_PLACEHOLDERS = [0, 1, 2, 3];
const GRID_PLACEHOLDERS = [0, 1, 2, 3, 4, 5];

export type PageLoadingStateProps = {
  className?: string;
  variant?: "detail" | "grid" | "list";
};

const renderListSkeleton = () => {
  return LIST_PLACEHOLDERS.map((item) => (
    <div key={item} className={cn(surfaceCardVariants(), "p-4")}>
      <div className="flex items-start gap-3">
        <Skeleton className="h-10 w-10 rounded-xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-40" />
          <Skeleton className="h-3 w-24" />
          <Skeleton className="h-3 w-full" />
        </div>
      </div>
    </div>
  ));
};

const renderGridSkeleton = () => {
  return (
    <>
      <div className="flex items-center gap-2 pb-1">
        <Skeleton className="h-7 w-16 rounded-full" />
        <Skeleton className="h-7 w-20 rounded-full" />
        <Skeleton className="h-7 w-16 rounded-full" />
        <Skeleton className="ml-auto hidden h-8 w-56 sm:block" />
      </div>
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {GRID_PLACEHOLDERS.map((item) => (
          <div key={item} className={cn(surfaceCardVariants(), "p-4")}>
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <Skeleton className="h-9 w-9 rounded-lg" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <Skeleton className="h-4 w-32" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
              <div className="flex items-center gap-2 border-t border-border/60 pt-3">
                <Skeleton className="h-5 w-14 rounded-full" />
                <Skeleton className="h-5 w-20 rounded-full" />
                <Skeleton className="ml-auto h-3 w-12" />
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
};

const renderDetailSkeleton = () => {
  return (
    <div className="space-y-4">
      <div className={cn(surfaceCardVariants(), "p-4")}>
        <div className="space-y-3">
          <Skeleton className="h-5 w-48" />
          <Skeleton className="h-3 w-28" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-5/6" />
        </div>
      </div>
      <div className={cn(surfaceCardVariants(), "p-4")}>
        <div className="space-y-3">
          <Skeleton className="h-4 w-32" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-full" />
          <Skeleton className="h-3 w-2/3" />
        </div>
      </div>
    </div>
  );
};

export const PageLoadingState = ({ className, variant = "list" }: PageLoadingStateProps) => {
  const { t } = useTranslation();
  const hydrated = useHydrated();

  return (
    <div
      aria-busy="true"
      aria-label={hydrated ? t("common.loading") : undefined}
      className={cn(
        "flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-4 pb-8 pt-4 sm:px-7",
        className,
      )}
      data-testid="page-loading-state"
      role="status"
    >
      {variant === "grid"
        ? renderGridSkeleton()
        : variant === "detail"
          ? renderDetailSkeleton()
          : renderListSkeleton()}
    </div>
  );
};
