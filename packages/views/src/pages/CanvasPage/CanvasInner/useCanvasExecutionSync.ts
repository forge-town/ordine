import { useEffect, useRef } from "react";
import { useList, useOne } from "@refinedev/core";
import type { ExecutionEvent, ExecutionJob } from "@repo/schemas";
import { useStore } from "zustand";
import { terminalStates } from "../../ExecutionWorkspacePage/useJobData";
import { useCanvasPageStore } from "../_store";

export const useCanvasExecutionSync = () => {
  const store = useCanvasPageStore();
  const activeJobId = useStore(store, (state) => state.activeJobId);
  const receiveExecutionJob = useStore(store, (state) => state.receiveExecutionJob);
  const receiveExecutionEvents = useStore(store, (state) => state.receiveExecutionEvents);
  const cursorRef = useRef(0);
  const trackedJobIdRef = useRef<string | null>(null);

  if (trackedJobIdRef.current !== activeJobId) {
    trackedJobIdRef.current = activeJobId;
    cursorRef.current = 0;
  }

  const jobQuery = useOne<ExecutionJob>({
    dataProviderName: "execution",
    id: activeJobId ?? "none",
    queryOptions: {
      enabled: Boolean(activeJobId),
      refetchInterval: (query) =>
        terminalStates.includes(query.state.data?.data.state ?? "") ? false : 1500,
      retry: false,
    },
    resource: "jobs",
  });

  const isTerminal = terminalStates.includes(jobQuery.result?.state ?? "");

  const eventsQuery = useList<ExecutionEvent>({
    dataProviderName: "execution",
    meta: { afterSequence: cursorRef.current, jobId: activeJobId ?? "" },
    pagination: { mode: "off" },
    queryOptions: {
      enabled: Boolean(activeJobId),
      refetchInterval: isTerminal ? false : 1500,
      retry: false,
    },
    resource: "job-events",
  });

  useEffect(() => {
    if (jobQuery.result) {
      receiveExecutionJob(jobQuery.result);
    }
  }, [jobQuery.result, receiveExecutionJob]);

  useEffect(() => {
    const events = eventsQuery.result.data;
    if (!activeJobId || events.length === 0) return;

    const latestSequence = events.at(-1)?.sequence ?? cursorRef.current;
    if (latestSequence > cursorRef.current) {
      cursorRef.current = latestSequence;
    }
    receiveExecutionEvents(events);
  }, [activeJobId, eventsQuery.result.data, receiveExecutionEvents]);
};
