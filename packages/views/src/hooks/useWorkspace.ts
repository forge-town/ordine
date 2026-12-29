import { useMemo } from "react";
import { useStore } from "zustand";
import { sidebarStore } from "../store/sidebarStore";

export const useWorkspaceId = () => useStore(sidebarStore, (state) => state.currentWorkspaceId);
export const activeWorkspaceId = () => sidebarStore.getState().currentWorkspaceId;
export const useWorkspaceFilters = () => {
  const workspaceId = useWorkspaceId();

  return useMemo(
    () => [
      {
        field: "workspaceId",
        operator: "eq" as const,
        value: workspaceId,
      },
    ],
    [workspaceId],
  );
};
