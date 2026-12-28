import { useEffect, useMemo } from "react";
import { useStore } from "zustand";
import type { AgentRunEventsTransport } from "../../lib/agentRunEventsClient";
import {
  acquireAgentActivity,
  createIdleActivityStore,
  getAgentActivityEntry,
  selectAgentActivityViewModel,
} from "./agentActivityStore";

export const useAgentActivity = ({
  runId,
  platform,
}: {
  runId: string | null | undefined;
  platform: AgentRunEventsTransport;
}) => {
  const entry = useMemo(
    () => (runId ? getAgentActivityEntry(runId, platform) : null),
    [platform, runId],
  );
  useEffect(() => {
    if (!entry) return;

    return acquireAgentActivity(entry);
  }, [entry]);

  const store = useMemo(() => entry?.store ?? createIdleActivityStore(platform), [entry, platform]);
  const viewModel = useStore(store, selectAgentActivityViewModel);

  return entry ? viewModel : { ...viewModel, runId: null };
};
