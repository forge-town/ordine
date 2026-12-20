import { Button } from "@repo/ui/button";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { surfaceCardVariants } from "@repo/ui/card";
import type { ExecutionJobSummary, Routine } from "@repo/schemas";
import { cn } from "@repo/ui/lib/utils";
import {
  CAL_START,
  CAL_END,
  HOUR_HEIGHT,
  sameDay,
  hhmm,
  eventStyle,
  placeDayEvents,
} from "./calendarEvents";
import { useCalendarWeek } from "./useCalendarWeek";

export type JobsCalendarProps = {
  jobs: ExecutionJobSummary[];
  routines: Routine[];
  onEditRoutine: (routine: Routine) => void;
  onNewRoutine: () => void;
  onOpenJob: (job: ExecutionJobSummary) => void;
};
export const JobsCalendar = (props: JobsCalendarProps) => {
  const calendarWeek = useCalendarWeek(props);
  const { onEditRoutine, onOpenJob } = props;
  const {
    t,
    weekOffset,
    handlePreviousWeek,
    handleCurrentWeek,
    handleNextWeek,
    handleNewRoutine,
    now,
    days,
    occurrencesResult,
    events,
    gridHeight,
    nowTop,
    rangeLabel,
  } = calendarWeek;

  return (
    <div className={cn(surfaceCardVariants(), "overflow-x-auto")} data-testid="jobs-calendar">
      <div className="min-w-[760px]">
        <div className="flex items-center gap-2 border-b border-border/70 px-3.5 py-2.5">
          <span className="text-[13px] font-semibold">{rangeLabel}</span>
          <span className="text-[10.5px] text-muted-foreground">
            {weekOffset === 0
              ? t("jobs.calendar.thisWeek")
              : weekOffset > 0
                ? `+${weekOffset}w`
                : `${weekOffset}w`}
          </span>
          <div className="ml-auto flex items-center gap-1">
            <span className="mr-2 hidden items-center gap-3 text-[10px] text-muted-foreground lg:flex">
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-3 rounded-sm bg-surface ring-1 ring-border" />
                {t("jobs.calendar.ranLegend")}
              </span>
              <span className="inline-flex items-center gap-1">
                <span className="h-2 w-3 rounded-sm border border-dashed border-border-strong" />
                {t("jobs.calendar.scheduledLegend")}
              </span>
            </span>
            <Button
              unstyled
              aria-label={t("jobs.calendar.previousWeek")}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              data-testid="jobs-calendar-prev"
              type="button"
              onClick={handlePreviousWeek}
            >
              <ChevronLeft className="size-3.5" />
            </Button>
            <Button
              unstyled
              className="rounded-lg px-2 py-1 text-[11px] font-medium text-muted-foreground hover:bg-accent hover:text-foreground"
              data-testid="jobs-calendar-today"
              type="button"
              onClick={handleCurrentWeek}
            >
              {t("jobs.calendar.today")}
            </Button>
            <Button
              unstyled
              aria-label={t("jobs.calendar.nextWeek")}
              className="rounded-lg p-1.5 text-muted-foreground hover:bg-accent hover:text-foreground"
              data-testid="jobs-calendar-next"
              type="button"
              onClick={handleNextWeek}
            >
              <ChevronRight className="size-3.5" />
            </Button>
            <div className="mx-1 h-4 w-px bg-border" />
            <Button
              unstyled
              className="inline-flex items-center gap-1 rounded-lg bg-foreground px-2.5 py-1.5 text-[11px] font-medium text-background hover:opacity-90"
              data-testid="jobs-calendar-schedule"
              type="button"
              onClick={handleNewRoutine}
            >
              <Plus className="size-3" />
              {t("jobs.calendar.schedule")}
            </Button>
          </div>
        </div>

        {occurrencesResult.data?.truncated ||
        occurrencesResult.data?.occurrences?.some((occurrence) => occurrence.aggregated) ? (
          <div
            className="border-b border-border/70 bg-surface-2/60 px-3.5 py-1.5 text-[10px] text-muted-foreground"
            data-testid="jobs-calendar-condensed"
          >
            {t("jobs.calendar.condensed", {
              defaultValue: "High-frequency schedules are condensed to one block per hour.",
            })}
          </div>
        ) : null}

        <div
          className="grid border-b border-border/70"
          style={{ gridTemplateColumns: "48px repeat(7, 1fr)" }}
        >
          <div />
          {days.map((day) => {
            const isToday = sameDay(day, now);

            return (
              <div
                key={day.toISOString()}
                className="flex items-center justify-center gap-1.5 border-l border-border/50 py-2"
              >
                <span
                  className={cn(
                    "text-[10px] uppercase",
                    isToday ? "font-semibold text-foreground" : "text-muted-foreground",
                  )}
                >
                  {day.toLocaleDateString(undefined, { weekday: "short" })}
                </span>
                <span
                  className={cn(
                    "flex size-5 items-center justify-center rounded-full text-[11px] tabular-nums",
                    isToday ? "bg-foreground font-semibold text-background" : "text-foreground/80",
                  )}
                >
                  {day.getDate()}
                </span>
              </div>
            );
          })}
        </div>

        <div
          className="relative grid"
          style={{ gridTemplateColumns: "48px repeat(7, 1fr)", height: gridHeight }}
        >
          <div className="relative">
            {Array.from({ length: CAL_END - CAL_START }, (_, index) => (
              <div
                key={index}
                className="absolute right-2 -translate-y-1/2 font-mono text-[9px] text-muted-foreground/80"
                style={{ top: index * HOUR_HEIGHT || 8 }}
              >
                {index === 0 ? "" : `${String(CAL_START + index).padStart(2, "0")}:00`}
              </div>
            ))}
          </div>
          {days.map((day) => {
            const isToday = sameDay(day, now);
            const dayEvents = placeDayEvents(events.filter((event) => sameDay(event.at, day)));

            return (
              <div
                key={day.toISOString()}
                className={cn("relative border-l border-border/50", isToday && "bg-accent/25")}
              >
                {Array.from({ length: CAL_END - CAL_START }, (_, index) => (
                  <div
                    key={index}
                    className="absolute inset-x-0 border-t border-border/40"
                    style={{ top: index * HOUR_HEIGHT }}
                  />
                ))}
                {dayEvents.map(({ col, cols, event, top }) => {
                  const width = 100 / cols;
                  const handleEventClick = () => {
                    if (event.routine) {
                      onEditRoutine(event.routine);

                      return;
                    }
                    if (event.job) onOpenJob(event.job);
                  };

                  return (
                    <Button
                      key={event.id}
                      unstyled
                      className={cn(
                        "absolute z-10 flex items-center gap-1 truncate rounded-md px-1.5 text-left text-[9.5px] font-medium leading-none transition-all hover:z-20 hover:shadow-float",
                        eventStyle(event.status),
                      )}
                      data-testid={`jobs-calendar-block-${event.id}`}
                      style={{
                        height: 20,
                        left: `calc(${col * width}% + 4px)`,
                        top: top + 1,
                        width: `calc(${width}% - 8px)`,
                      }}
                      title={`${event.label} · ${event.status} · ${event.job && !event.job.startedAt ? t("executionUi.createdAt") + " " : ""}${hhmm(event.at)}${event.aggregated ? " · +" : ""}`}
                      type="button"
                      onClick={handleEventClick}
                    >
                      {event.status === "running" ? (
                        <span className="size-1 shrink-0 animate-pulse rounded-full bg-background" />
                      ) : null}
                      {event.status === "succeeded" ? (
                        <span className="size-1 shrink-0 rounded-full bg-success" />
                      ) : null}
                      {event.status === "failed" ? (
                        <span className="size-1 shrink-0 rounded-full bg-destructive" />
                      ) : null}
                      <span className="truncate">{event.label}</span>
                      {event.aggregated ? (
                        <span className="shrink-0 text-[8px] text-muted-foreground">+</span>
                      ) : null}
                      {cols === 1 ? (
                        <span
                          className={cn(
                            "ml-auto shrink-0 font-mono text-[8.5px]",
                            event.status === "running" ? "opacity-70" : "text-muted-foreground",
                          )}
                        >
                          {hhmm(event.at)}
                        </span>
                      ) : null}
                    </Button>
                  );
                })}
                {isToday && nowTop > 0 && nowTop < gridHeight ? (
                  <div
                    className="pointer-events-none absolute inset-x-0 z-20"
                    data-testid="jobs-calendar-now"
                    style={{ top: nowTop }}
                  >
                    <div className="h-px w-full bg-destructive/75" />
                    <div className="absolute -left-0.5 -top-[2.5px] size-[5px] rounded-full bg-destructive" />
                  </div>
                ) : null}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};
