import type { ExecutionJobSummary, Routine } from "@repo/schemas";

export type CalendarEvent = {
  at: Date;
  id: string;
  job?: ExecutionJobSummary;
  label: string;
  routine?: Routine;
  status: ExecutionJobSummary["state"] | "scheduled";
  aggregated?: boolean;
};
export const DAY_MS = 86_400_000;
export const CAL_START = 0;
export const CAL_END = 24;
export const HOUR_HEIGHT = 34;
export const mondayOf = (date: Date): Date => {
  const day = new Date(date);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));

  return day;
};
export const sameDay = (a: Date, b: Date) => a.toDateString() === b.toDateString();
export const hhmm = (date: Date) =>
  date.toLocaleTimeString(undefined, { hour: "2-digit", hour12: false, minute: "2-digit" });
export const eventStyle = (status: CalendarEvent["status"]): string => {
  if (status === "scheduled") {
    return "border border-dashed border-border-strong bg-transparent text-muted-foreground";
  }
  if (status === "running") {
    return "bg-foreground text-background";
  }
  if (status === "failed" || status === "timed_out" || status === "interrupted") {
    return "bg-destructive/[0.08] text-foreground ring-1 ring-destructive/30";
  }
  if (status === "paused" || status === "queued") {
    return "bg-surface-2 text-foreground ring-1 ring-border-strong";
  }
  if (status === "cancelled") {
    return "bg-surface-2/60 text-muted-foreground ring-1 ring-border";
  }

  return "bg-surface text-foreground ring-1 ring-border shadow-soft";
};
export const placeDayEvents = (events: CalendarEvent[]) => {
  const sorted = events
    .map((event) => ({
      event,
      top: (event.at.getHours() + event.at.getMinutes() / 60 - CAL_START) * HOUR_HEIGHT,
    }))
    .sort((left, right) => left.top - right.top);
  const placed: Array<(typeof sorted)[number] & { col: number; cols: number }> = [];

  const clusters: (typeof sorted)[] = [];
  for (const item of sorted) {
    const cluster = clusters.at(-1);
    if (!cluster || item.top - cluster[0]!.top >= 22) clusters.push([item]);
    else cluster.push(item);
  }
  for (const cluster of clusters) {
    cluster.forEach((item, col) => placed.push({ ...item, col, cols: cluster.length }));
  }

  return placed;
};
