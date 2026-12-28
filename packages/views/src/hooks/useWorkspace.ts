import { useStore } from "zustand";
import { sidebarStore } from "../store/sidebarStore";

export const useWorkspaceId = () => useStore(sidebarStore, (state) => state.currentWorkspaceId);
export const activeWorkspaceId = () => sidebarStore.getState().currentWorkspaceId;
export const useWorkspaceFilters = () => [
  {
    field: "workspaceId",
    operator: "eq" as const,
    value: useWorkspaceId(),
  },
];
