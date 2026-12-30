import { useMemo } from "react";
import { useStore } from "zustand";
import { sidebarStore } from "../store/sidebarStore";

export const useWorkspaceId = () =>
  useStore(sidebarStore, (state) =>
    state.activeRemoteWorkspace
      ? state.activeRemoteWorkspace.remoteWorkspaceId
      : state.currentWorkspaceId,
  );

export const activeWorkspaceId = () => {
  const state = sidebarStore.getState();

  return state.activeRemoteWorkspace
    ? state.activeRemoteWorkspace.remoteWorkspaceId
    : state.currentWorkspaceId;
};

export const useActiveRemoteWorkspace = () =>
  useStore(sidebarStore, (state) => state.activeRemoteWorkspace);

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
