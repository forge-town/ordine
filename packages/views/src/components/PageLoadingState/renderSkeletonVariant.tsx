import type { ReactNode } from "react";
import { surfaceCardVariants } from "@repo/ui/card";
import { Skeleton } from "@repo/ui/skeleton";
import { cn } from "@repo/ui/lib/utils";

export type PageLoadingVariant =
  | "canvas"
  | "components"
  | "connectors"
  | "detail"
  | "grid"
  | "job-detail"
  | "jobs"
  | "list"
  | "operations-grid"
  | "operations-list"
  | "pipelines"
  | "runtimes"
  | "skills"
  | "table"
  | "usage";

const TWO = [0, 1];
const THREE = [0, 1, 2];
const FOUR = [0, 1, 2, 3];
const FIVE = [0, 1, 2, 3, 4];
const SIX = [0, 1, 2, 3, 4, 5];

const JOBS_COLUMNS = "grid-cols-[minmax(220px,1fr)_110px_88px_76px_76px_104px]";

const renderListSkeleton = () => (
  <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
    <div className="divide-y divide-border overflow-hidden rounded-xl border border-border bg-surface">
      {FIVE.map((item) => (
        <div key={item} className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-44" />
            <Skeleton className="h-3 w-64 max-w-full" />
          </div>
          <Skeleton className="hidden h-5 w-16 shrink-0 rounded-full sm:block" />
          <Skeleton className="h-3.5 w-24 shrink-0" />
        </div>
      ))}
    </div>
  </div>
);

const renderGridSkeleton = () => (
  <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
    <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
      {SIX.map((item) => (
        <div key={item} className={cn(surfaceCardVariants(), "p-3.5")}>
          <div className="flex items-center gap-2.5">
            <Skeleton className="size-8 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="h-3 w-20" />
            </div>
          </div>
          <Skeleton className="mt-3 h-3 w-full" />
          <Skeleton className="mt-1.5 h-3 w-4/5" />
          <div className="mt-3 flex items-center gap-2 border-t border-border/60 pt-2.5">
            <Skeleton className="h-5 w-16 rounded-full" />
            <Skeleton className="ml-auto h-3 w-14" />
          </div>
        </div>
      ))}
    </div>
  </div>
);

const renderDetailSkeleton = () => (
  <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
    <div className={cn(surfaceCardVariants(), "p-4 sm:p-5")}>
      <div className="flex items-start gap-3">
        <Skeleton className="size-10 shrink-0 rounded-lg" />
        <div className="min-w-0 flex-1 space-y-2.5">
          <Skeleton className="h-4 w-48" />
          <Skeleton className="h-3 w-full max-w-xl" />
          <Skeleton className="h-3 w-3/4 max-w-md" />
        </div>
      </div>
    </div>
    <div className={cn(surfaceCardVariants(), "space-y-3 p-4 sm:p-5")}>
      <Skeleton className="h-4 w-32" />
      <Skeleton className="h-3 w-full" />
      <Skeleton className="h-3 w-11/12" />
      <Skeleton className="h-3 w-2/3" />
    </div>
  </div>
);

const renderPipelinesSkeleton = () => (
  <>
    <div className="flex shrink-0 flex-col gap-2 px-4 py-4 sm:px-7">
      <div className="flex flex-wrap items-center gap-2">
        <div className="flex items-center gap-1">
          <Skeleton className="h-7 w-16 rounded-full" />
          <Skeleton className="h-7 w-18 rounded-full" />
          <Skeleton className="h-7 w-16 rounded-full" />
        </div>
        <Skeleton className="ml-auto h-8 w-full rounded-lg sm:w-60" />
      </div>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-px sm:px-7">
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 2xl:grid-cols-3">
        {SIX.map((item) => (
          <div key={item} className={cn(surfaceCardVariants(), "flex min-h-64 flex-col p-4")}>
            <div className="flex items-center gap-3">
              <Skeleton className="size-9 shrink-0 rounded-lg" />
              <Skeleton className="h-3.5 w-20" />
            </div>
            <Skeleton className="mt-3.5 h-4 w-40" />
            <div className="mt-2 min-h-9 space-y-1.5">
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-4/5" />
            </div>
            <div className="mt-3 grid grid-cols-2 divide-x divide-border/60 rounded-lg border border-border/70 bg-surface-2/60 px-2 py-2.5">
              <div className="flex flex-col items-center gap-1.5">
                <Skeleton className="h-4 w-8" />
                <Skeleton className="h-2.5 w-14" />
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <Skeleton className="h-4 w-10" />
                <Skeleton className="h-2.5 w-14" />
              </div>
            </div>
            <div className="mt-auto flex items-center justify-between border-t border-border/60 pt-3">
              <Skeleton className="h-5 w-16 rounded-full" />
              <Skeleton className="h-7 w-16 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  </>
);

const renderJobsSkeleton = () => (
  <>
    <div className="flex shrink-0 flex-wrap items-center gap-3 px-4 py-4 sm:px-7">
      <Skeleton className="h-9 w-36 rounded-xl" />
      <div className="flex w-full min-w-0 flex-col gap-2 lg:flex-1 lg:flex-row lg:items-center lg:justify-end">
        <div className="flex flex-wrap items-center gap-1">
          {FIVE.map((chip) => (
            <Skeleton key={chip} className="h-7 w-16 rounded-full" />
          ))}
        </div>
        <Skeleton className="h-8 w-full shrink-0 rounded-lg lg:w-52" />
      </div>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-px sm:px-7">
      <div className={cn(surfaceCardVariants(), "overflow-hidden")}>
        <div className="overflow-x-auto">
          <div className="min-w-[760px]">
            <div
              className={cn(
                "grid items-center gap-3 border-b border-border/70 bg-surface-2/50 px-3.5 py-2.5",
                JOBS_COLUMNS,
              )}
            >
              <Skeleton className="h-3 w-16" />
              <Skeleton className="h-3 w-12" />
              <Skeleton className="h-3 w-12" />
              <Skeleton className="ml-auto h-3 w-10" />
              <Skeleton className="ml-auto h-3 w-12" />
              <Skeleton className="ml-auto h-3 w-12" />
            </div>
            <div className="divide-y divide-border/60">
              {SIX.map((row) => (
                <div key={row} className={cn("grid items-center gap-3 px-3.5 py-3", JOBS_COLUMNS)}>
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-3.5 w-36" />
                    <Skeleton className="h-3 w-20" />
                  </div>
                  <Skeleton className="h-5 w-16 rounded-full" />
                  <Skeleton className="h-3 w-12" />
                  <Skeleton className="ml-auto h-3 w-10" />
                  <Skeleton className="ml-auto h-3 w-6" />
                  <div className="flex justify-end gap-1">
                    <Skeleton className="size-6 rounded-md" />
                    <Skeleton className="size-6 rounded-md" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  </>
);

const renderJobDetailSkeleton = () => (
  <>
    <header
      className="flex h-[38px] shrink-0 items-center justify-between gap-3 border-b border-border/70 bg-background px-4 sm:px-7"
      data-slot="page-top-bar"
      data-tauri-drag-region=""
    >
      <div className="flex min-w-0 items-center gap-2">
        <Skeleton className="h-3.5 w-14" />
        <Skeleton className="size-3 rounded-sm" />
        <Skeleton className="h-4 w-40" />
        <Skeleton className="h-5 w-14 rounded-full" />
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        <Skeleton className="h-7 w-20 rounded-md" />
        <Skeleton className="h-7 w-20 rounded-md" />
        <Skeleton className="size-7 rounded-md" />
      </div>
    </header>
    <div className="min-h-0 flex-1 overflow-y-auto px-4 py-5 sm:px-7">
      <div className="mx-auto max-w-6xl space-y-5">
        <section className="overflow-hidden rounded-xl border border-border bg-surface">
          <div className="h-0.5 w-full bg-border/70" />
          <div className="space-y-4 p-5">
            <div className="space-y-2">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="size-2 rounded-full" />
                  <Skeleton className="h-4 w-24" />
                </div>
                <Skeleton className="h-3.5 w-24" />
              </div>
              <Skeleton className="h-1.5 w-full rounded-full" />
            </div>
            <div className="grid grid-cols-2 divide-y divide-border/60 rounded-lg border border-border/70 bg-surface-2/50 sm:grid-cols-4 sm:divide-x sm:divide-y-0">
              {FOUR.map((kpi) => (
                <div key={kpi} className="space-y-2 px-3.5 py-3">
                  <Skeleton className="h-3 w-16" />
                  <Skeleton className="h-4 w-20" />
                </div>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-5 border-t border-border/60 pt-3">
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-32" />
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
        </section>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="min-w-0 lg:col-span-8">
            <div className={cn(surfaceCardVariants(), "space-y-3 p-4")}>
              <div className="flex items-center justify-between">
                <Skeleton className="h-4 w-28" />
                <Skeleton className="h-3.5 w-16" />
              </div>
              {THREE.map((step) => (
                <div key={step} className="rounded-lg border border-border/70 p-3.5">
                  <div className="flex items-center gap-2.5">
                    <Skeleton className="size-5 rounded-full" />
                    <Skeleton className="h-3.5 w-40" />
                    <Skeleton className="ml-auto h-3 w-14" />
                  </div>
                </div>
              ))}
            </div>
          </div>
          <div className="min-w-0 space-y-4 lg:col-span-4">
            <div className={cn(surfaceCardVariants(), "space-y-3 p-4")}>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-12 w-full rounded-lg" />
            </div>
            <div className={cn(surfaceCardVariants(), "space-y-2.5 p-4")}>
              <Skeleton className="h-4 w-24" />
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-5/6" />
              <Skeleton className="h-3 w-2/3" />
            </div>
          </div>
        </div>
      </div>
    </div>
  </>
);

const renderTableSkeleton = () => (
  <>
    <div className="flex shrink-0 flex-wrap items-center gap-3 px-4 py-4 sm:px-7">
      <Skeleton className="h-8 w-full rounded-lg sm:w-64" />
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6 pt-px sm:px-7">
      <div className={cn(surfaceCardVariants(), "overflow-hidden")}>
        <div className="grid grid-cols-[minmax(180px,2fr)_1fr_1fr_1fr_1fr] items-center gap-4 border-b border-border/70 bg-surface-2/40 px-4 py-2.5">
          {FIVE.map((col) => (
            <Skeleton key={col} className="h-3 w-16" />
          ))}
        </div>
        <div className="divide-y divide-border/60">
          {FIVE.map((row) => (
            <div
              key={row}
              className="grid grid-cols-[minmax(180px,2fr)_1fr_1fr_1fr_1fr] items-center gap-4 px-4 py-3.5"
            >
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Skeleton className="h-3.5 w-28" />
                  <Skeleton className="h-2.5 w-40" />
                </div>
              </div>
              <Skeleton className="h-5 w-20 rounded-full" />
              <Skeleton className="h-4 w-16" />
              <Skeleton className="h-4 w-14" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          ))}
        </div>
      </div>
    </div>
  </>
);

const renderSkillsSkeleton = () => (
  <>
    <div className="flex shrink-0 flex-wrap items-center gap-3 border-b border-border bg-background px-4 py-3 sm:px-7">
      <Skeleton className="h-8 min-w-52 flex-1 rounded-lg sm:max-w-xs" />
      <div className="flex items-center gap-1">
        <Skeleton className="h-7 w-12 rounded-md" />
        <Skeleton className="h-7 w-14 rounded-md" />
        <Skeleton className="h-7 w-14 rounded-md" />
      </div>
    </div>
    <div className="shrink-0 border-b border-border bg-muted/20 px-4 py-3 sm:px-7">
      <div className="flex flex-wrap items-center gap-2">
        <Skeleton className="h-8 min-w-64 flex-1 rounded-lg sm:max-w-xl" />
        <Skeleton className="h-8 w-24 rounded-md" />
      </div>
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
        {SIX.map((item) => (
          <div
            key={item}
            className={cn(surfaceCardVariants(), "flex min-h-[186px] flex-col p-3.5")}
          >
            <div className="flex items-start gap-2.5">
              <Skeleton className="size-8 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-3.5 w-32" />
                <Skeleton className="h-2.5 w-20" />
              </div>
              <Skeleton className="h-5 w-14 rounded-full" />
            </div>
            <Skeleton className="mt-3 h-3.5 w-36" />
            <Skeleton className="mt-1.5 h-3 w-full" />
            <Skeleton className="mt-1 h-3 w-4/5" />
            <Skeleton className="mt-2.5 h-7 w-full rounded-lg" />
            <div className="mt-auto flex items-center gap-2 pt-2.5">
              <Skeleton className="h-3 w-28" />
            </div>
          </div>
        ))}
      </div>
    </div>
  </>
);

const renderRuntimesSkeleton = () => (
  <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
    <div className="space-y-6">
      <section>
        <div className="mb-3 flex items-center gap-2">
          <Skeleton className="size-3.5 rounded-sm" />
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-4 w-6 rounded-full" />
        </div>
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
          {TWO.map((item) => (
            <div
              key={item}
              className={cn(surfaceCardVariants(), "flex min-h-[210px] flex-col p-4")}
            >
              <div className="flex items-center gap-3">
                <Skeleton className="size-9 shrink-0 rounded-lg" />
                <div className="min-w-0 flex-1 space-y-1.5">
                  <div className="flex items-center gap-2">
                    <Skeleton className="h-4 w-28" />
                    <Skeleton className="h-4 w-16 rounded-full" />
                  </div>
                  <Skeleton className="h-3 w-44" />
                </div>
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
              <div className="mt-3 flex flex-wrap gap-1.5">
                <Skeleton className="h-5 w-20 rounded-md" />
                <Skeleton className="h-5 w-16 rounded-md" />
                <Skeleton className="h-5 w-24 rounded-md" />
                <Skeleton className="h-5 w-18 rounded-md" />
              </div>
              <div className="mt-3 rounded-lg bg-surface-2/70 px-3 py-2.5 ring-1 ring-border/70">
                <Skeleton className="h-3 w-20" />
                <div className="mt-2 flex gap-1.5">
                  <Skeleton className="h-5 w-20 rounded-md" />
                  <Skeleton className="h-5 w-24 rounded-md" />
                  <Skeleton className="h-5 w-18 rounded-md" />
                </div>
              </div>
              <div className="mt-3 rounded-lg bg-surface-2/70 px-3 py-2.5 ring-1 ring-border/70">
                <Skeleton className="h-3 w-20" />
                <Skeleton className="mt-1.5 h-3 w-56 max-w-full" />
              </div>
              <div className="mt-3 flex items-center gap-2 border-t border-border/70 pt-3">
                <Skeleton className="h-3.5 w-24" />
                <Skeleton className="ml-auto h-7 w-20 rounded-md" />
              </div>
            </div>
          ))}
        </div>
      </section>
      <div className="flex h-10 w-full items-center justify-between rounded-xl bg-surface-2/40 px-3.5 ring-1 ring-border/80">
        <div className="flex items-center gap-2">
          <Skeleton className="size-4 rounded-sm" />
          <Skeleton className="h-3.5 w-24" />
          <Skeleton className="h-4 w-6 rounded-full" />
        </div>
        <Skeleton className="h-3 w-12" />
      </div>
    </div>
  </div>
);

const renderConnectorsSkeleton = () => (
  <>
    <div className="flex shrink-0 flex-wrap items-center gap-1 border-b border-border bg-background px-4 py-3 sm:px-7">
      {FOUR.map((item) => (
        <Skeleton key={item} className="h-7 w-16 rounded-md" />
      ))}
    </div>
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-2 2xl:grid-cols-3">
        {SIX.map((item) => (
          <div key={item} className={cn(surfaceCardVariants(), "flex min-h-[164px] flex-col p-4")}>
            <div className="flex items-start gap-3">
              <Skeleton className="size-9 shrink-0 rounded-lg" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <Skeleton className="h-4 w-32" />
                <Skeleton className="h-3 w-20" />
              </div>
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
            <Skeleton className="mt-3 h-3 w-full" />
            <Skeleton className="mt-1.5 h-3 w-3/4" />
            <div className="mt-auto flex items-center justify-between border-t border-border/60 pt-3">
              <Skeleton className="h-3 w-20" />
              <Skeleton className="h-7 w-16 rounded-md" />
            </div>
          </div>
        ))}
      </div>
    </div>
  </>
);

const renderUsageSkeleton = () => (
  <div className="min-h-0 flex-1 space-y-5 overflow-y-auto px-4 pb-8 pt-4 sm:px-7">
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {FOUR.map((stat) => (
        <div key={stat} className={cn(surfaceCardVariants(), "space-y-2 p-4")}>
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-6 w-24" />
          <Skeleton className="h-3 w-28" />
        </div>
      ))}
    </div>
    <div className={cn(surfaceCardVariants(), "p-5")}>
      <div className="mb-4 flex items-center justify-between">
        <Skeleton className="h-4 w-28" />
        <Skeleton className="h-3 w-32" />
      </div>
      <div className="flex h-[190px] items-end gap-3 px-2 pt-6">
        {[40, 68, 52, 84, 60, 74, 46, 90, 58, 70, 48, 64].map((height, index) => (
          <Skeleton key={index} className="flex-1 rounded-t-sm" style={{ height: `${height}%` }} />
        ))}
      </div>
    </div>
    <div className="grid grid-cols-1 gap-3 xl:grid-cols-2">
      {TWO.map((panel) => (
        <div key={panel} className={cn(surfaceCardVariants(), "space-y-3 p-5")}>
          <Skeleton className="h-4 w-28" />
          {FOUR.map((row) => (
            <div key={row} className="space-y-1.5">
              <div className="flex items-center justify-between">
                <Skeleton className="h-3 w-32" />
                <Skeleton className="h-3 w-16" />
              </div>
              <Skeleton className="h-1.5 w-full rounded-full" />
            </div>
          ))}
        </div>
      ))}
    </div>
  </div>
);

const renderOperationsToolbar = () => (
  <div className="flex shrink-0 flex-wrap items-center gap-3 px-4 py-4 sm:px-7">
    <Skeleton className="h-8 basis-full rounded-lg sm:max-w-sm sm:flex-1" />
    <Skeleton className="h-8 w-36 rounded-lg" />
    <div className="ml-auto flex items-center gap-1">
      <Skeleton className="mr-2 h-3.5 w-6" />
      <Skeleton className="size-8 rounded-md" />
      <Skeleton className="size-8 rounded-md" />
    </div>
  </div>
);

const renderOperationsGridSkeleton = () => (
  <>
    {renderOperationsToolbar()}
    <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-px sm:px-7">
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {SIX.map((item) => (
          <div key={item} className={cn(surfaceCardVariants(), "flex min-h-[156px] flex-col p-4")}>
            <div className="flex items-center gap-2.5">
              <Skeleton className="size-8 shrink-0 rounded-lg" />
              <Skeleton className="h-4 w-36" />
            </div>
            <Skeleton className="mt-3 h-3 w-full" />
            <Skeleton className="mt-1.5 h-3 w-4/5" />
            <div className="mt-auto flex items-center gap-1.5 pt-3">
              <Skeleton className="h-5 w-14 rounded-full" />
              <Skeleton className="h-5 w-16 rounded-full" />
            </div>
          </div>
        ))}
      </div>
    </div>
  </>
);

const renderOperationsListSkeleton = () => (
  <>
    {renderOperationsToolbar()}
    <div className="min-h-0 flex-1 overflow-y-auto">
      <div className="divide-y divide-border">
        {SIX.map((item) => (
          <div key={item} className="flex items-center gap-3 px-4 py-3 sm:px-7">
            <Skeleton className="size-8 shrink-0 rounded-lg" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-3.5 w-40" />
              <Skeleton className="h-3 w-64 max-w-full" />
            </div>
            <Skeleton className="hidden h-5 w-16 rounded-full sm:block" />
          </div>
        ))}
      </div>
    </div>
  </>
);

const renderComponentsSkeleton = () => (
  <>
    <div className="flex shrink-0 flex-col gap-2 px-4 py-4 sm:px-7 lg:flex-row lg:items-center">
      <div className="flex flex-wrap items-center gap-1">
        {FIVE.map((chip) => (
          <Skeleton key={chip} className="h-7 w-16 rounded-full" />
        ))}
      </div>
      <Skeleton className="h-8 w-full shrink-0 rounded-lg lg:ml-auto lg:w-60" />
    </div>
    <div className="min-h-0 flex-1 space-y-6 overflow-y-auto px-4 pb-8 pt-px sm:px-7">
      <section>
        <div className="mb-2.5 flex items-center gap-2">
          <Skeleton className="size-3.5 rounded-sm" />
          <Skeleton className="h-3 w-20" />
          <Skeleton className="h-4 w-6 rounded-full" />
        </div>
        <div className="grid grid-cols-1 gap-3 xl:grid-cols-2 2xl:grid-cols-3">
          {SIX.map((item) => (
            <div
              key={item}
              className={cn(surfaceCardVariants(), "flex min-h-[144px] flex-col p-4")}
            >
              <div className="flex items-center gap-2.5">
                <Skeleton className="size-8 shrink-0 rounded-lg" />
                <Skeleton className="h-4 w-32" />
              </div>
              <Skeleton className="mt-3 h-3 w-full" />
              <Skeleton className="mt-1.5 h-3 w-3/4" />
              <div className="mt-auto flex items-center gap-1.5 pt-3">
                <Skeleton className="h-5 w-14 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  </>
);

const renderCanvasSkeleton = () => (
  <div className="flex h-full min-h-0 w-full flex-col overflow-hidden bg-background">
    <header
      className="flex h-[38px] shrink-0 items-center justify-between gap-2 border-b border-border/70 bg-background px-3"
      data-slot="page-top-bar"
      data-tauri-drag-region=""
    >
      <div className="flex items-center gap-2">
        <Skeleton className="h-7 w-18 rounded-lg" />
        <Skeleton className="h-7 w-28 rounded-lg" />
        <Skeleton className="h-5 w-36 rounded-md" />
      </div>
      <div className="flex items-center gap-1.5">
        <Skeleton className="hidden h-7 w-32 rounded-lg sm:block" />
        <Skeleton className="h-7 w-16 rounded-lg" />
        <Skeleton className="h-7 w-16 rounded-lg" />
      </div>
    </header>
    <div className="canvas-grid relative flex min-h-0 flex-1 items-center justify-center overflow-hidden p-8">
      <div className="flex items-center gap-6">
        {THREE.map((node) => (
          <div key={node} className="flex items-center gap-6">
            <div className={cn(surfaceCardVariants(), "w-48 space-y-2.5 p-3.5")}>
              <div className="flex items-center gap-2">
                <Skeleton className="size-6 rounded-md" />
                <Skeleton className="h-3.5 w-24" />
              </div>
              <Skeleton className="h-3 w-full" />
              <Skeleton className="h-3 w-2/3" />
            </div>
            {node < 2 ? <Skeleton className="hidden h-0.5 w-10 sm:block" /> : null}
          </div>
        ))}
      </div>
    </div>
  </div>
);

const VARIANT_RENDERERS: Record<PageLoadingVariant, () => ReactNode> = {
  canvas: renderCanvasSkeleton,
  components: renderComponentsSkeleton,
  connectors: renderConnectorsSkeleton,
  detail: renderDetailSkeleton,
  grid: renderGridSkeleton,
  "job-detail": renderJobDetailSkeleton,
  jobs: renderJobsSkeleton,
  list: renderListSkeleton,
  "operations-grid": renderOperationsGridSkeleton,
  "operations-list": renderOperationsListSkeleton,
  pipelines: renderPipelinesSkeleton,
  runtimes: renderRuntimesSkeleton,
  skills: renderSkillsSkeleton,
  table: renderTableSkeleton,
  usage: renderUsageSkeleton,
};

export const renderSkeletonVariant = (variant: PageLoadingVariant): ReactNode =>
  VARIANT_RENDERERS[variant]();
