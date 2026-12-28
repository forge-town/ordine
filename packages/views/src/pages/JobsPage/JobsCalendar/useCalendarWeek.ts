import { useMemo, useState } from "react";
import { useCustom } from "@refinedev/core";
import { useTranslation } from "react-i18next";
import type { RoutineOccurrencesResponse } from "@repo/schemas";
import {
  type CalendarEvent,
  DAY_MS,
  CAL_START,
  CAL_END,
  HOUR_HEIGHT,
  mondayOf,
} from "./calendarEvents";
import { type JobsCalendarProps } from "./JobsCalendar";

export const useCalendarWeek = (props: JobsCalendarProps) => {
  const { jobs, onNewRoutine, routines } = props;

  const { t, i18n } = useTranslation();
  const locale = i18n.resolvedLanguage || i18n.language;

  const [weekOffset, setWeekOffset] = useState(0);

  const handlePreviousWeek = () => setWeekOffset((value) => value - 1);

  const handleCurrentWeek = () => setWeekOffset(0);

  const handleNextWeek = () => setWeekOffset((value) => value + 1);

  const handleNewRoutine = onNewRoutine;

  const now = new Date();

  const weekStart = useMemo(
    () => new Date(mondayOf(now).getTime() + weekOffset * 7 * DAY_MS),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [weekOffset],
  );

  const days = useMemo(
    () => Array.from({ length: 7 }, (_, index) => new Date(weekStart.getTime() + index * DAY_MS)),
    [weekStart],
  );

  const weekEnd = useMemo(() => new Date(weekStart.getTime() + 7 * DAY_MS), [weekStart]);

  const { result: occurrencesResult } = useCustom<RoutineOccurrencesResponse>({
    config: {
      payload: {
        from: weekStart.toISOString(),
        to: weekEnd.toISOString(),
      },
    },
    method: "get",
    url: "routines/occurrences",
  });

  const routineById = useMemo(
    () => new Map(routines.map((routine) => [routine.id, routine])),
    [routines],
  );

  const events = useMemo(() => {
    const collected: CalendarEvent[] = [];
    for (const job of jobs) {
      const at = new Date(job.startedAt ?? job.createdAt);
      if (at < weekStart || at.getTime() >= weekStart.getTime() + 7 * DAY_MS) {
        continue;
      }
      collected.push({
        at,
        id: job.id,
        job,
        label: job.pipelineName,
        status: job.state,
      });
    }
    for (const occurrence of occurrencesResult.data?.occurrences ?? []) {
      const routine = routineById.get(occurrence.routineId);
      if (!routine?.enabled) {
        continue;
      }

      const at = new Date(occurrence.at);
      if (at.getTime() <= Date.now()) {
        continue;
      }
      collected.push({
        aggregated: occurrence.aggregated,
        at,
        id: `ghost-${routine.id}-${at.getTime()}`,
        label: routine.name,
        routine,
        status: "scheduled",
      });
    }

    return collected;
  }, [jobs, occurrencesResult.data?.occurrences, routineById, weekStart]);

  const gridHeight = (CAL_END - CAL_START) * HOUR_HEIGHT;

  const nowTop = (now.getHours() + now.getMinutes() / 60 - CAL_START) * HOUR_HEIGHT;

  const dateFormat = new Intl.DateTimeFormat(locale, { day: "numeric", month: "short" });
  const weekdayFormat = new Intl.DateTimeFormat(locale, { weekday: "short" });
  const rangeLabel = `${dateFormat.format(weekStart)} – ${dateFormat.format(days[6])}`;

  return {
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
    weekdayFormat,
  };
};
