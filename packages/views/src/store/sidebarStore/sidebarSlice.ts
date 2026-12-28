import { DEFAULT_WORKSPACE_ID } from "@repo/schemas";
import { browserStorage } from "@repo/ui/lib/browserStorage";
import type { StateCreator } from "zustand";
import { SidebarView, type SidebarViewType } from "./sidebarView";

const isPipelinePathname = (pathname: string): boolean =>
  pathname.startsWith("/canvas") || pathname.startsWith("/pipelines");

const CURRENT_WORKSPACE_STORAGE_KEY = "ordine.sidebar.currentWorkspaceId";

const readStoredCurrentWorkspaceId = () =>
  browserStorage.getItem(CURRENT_WORKSPACE_STORAGE_KEY) || DEFAULT_WORKSPACE_ID;
const writeStoredCurrentWorkspaceId = (value: string) =>
  browserStorage.setItem(CURRENT_WORKSPACE_STORAGE_KEY, value);

export interface SidebarSlice {
  view: SidebarViewType;
  searchOpen: boolean;
  newPipelineOpen: boolean;
  newPipelineWorkspaceVersion: number;
  currentWorkspaceId: string;

  handleSidebarLocationChange: (pathname: string) => void;
  handleSearchDialogOpenChange: (open: boolean) => void;
  handleSidebarMainViewButtonClick: () => void;
  handleSidebarPipelineViewButtonClick: () => void;
  handleSearchButtonClick: () => void;
  handleNewPipelineButtonClick: () => void;
  handleNewPipelineDialogOpenChange: (open: boolean) => void;
  handleNewPipelineWorkspaceReset: () => void;
  setCurrentWorkspaceId: (workspaceId: string) => void;
  syncCurrentWorkspaceId: (workspaceIds: string[]) => void;
}

export const createSidebarSlice: StateCreator<SidebarSlice> = (set, get) => ({
  view: SidebarView.Main,
  searchOpen: false,
  newPipelineOpen: false,
  newPipelineWorkspaceVersion: 0,
  currentWorkspaceId: readStoredCurrentWorkspaceId(),

  handleSidebarLocationChange: (pathname) =>
    set({ view: isPipelinePathname(pathname) ? SidebarView.Pipeline : SidebarView.Main }),
  handleSearchDialogOpenChange: (open) => set({ searchOpen: open }),
  handleSidebarMainViewButtonClick: () => set({ view: SidebarView.Main }),
  handleSidebarPipelineViewButtonClick: () => set({ view: SidebarView.Pipeline }),
  handleSearchButtonClick: () => set({ searchOpen: true }),
  handleNewPipelineButtonClick: () => set({ newPipelineOpen: true }),
  handleNewPipelineDialogOpenChange: (newPipelineOpen) => set({ newPipelineOpen }),
  handleNewPipelineWorkspaceReset: () =>
    set((state) => ({ newPipelineWorkspaceVersion: state.newPipelineWorkspaceVersion + 1 })),
  setCurrentWorkspaceId: (currentWorkspaceId) => {
    writeStoredCurrentWorkspaceId(currentWorkspaceId);
    set((state) => ({
      currentWorkspaceId,
      searchOpen: false,
      newPipelineOpen: false,
      newPipelineWorkspaceVersion: state.newPipelineWorkspaceVersion + 1,
    }));
  },
  syncCurrentWorkspaceId: (workspaceIds) => {
    const currentWorkspaceId = get().currentWorkspaceId;
    if (workspaceIds.includes(currentWorkspaceId)) return;
    get().setCurrentWorkspaceId(workspaceIds[0] ?? DEFAULT_WORKSPACE_ID);
  },
});
