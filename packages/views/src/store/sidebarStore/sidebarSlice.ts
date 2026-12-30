import { Result } from "neverthrow";
import {
  DEFAULT_WORKSPACE_ID,
  RemoteWorkspaceBindingSchema,
  type RemoteWorkspaceBinding,
} from "@repo/schemas";
import { browserStorage } from "@repo/ui/lib/browserStorage";
import type { StateCreator } from "zustand";
import { SidebarView, type SidebarViewType } from "./sidebarView";

const isPipelinePathname = (pathname: string): boolean =>
  pathname.startsWith("/canvas") || pathname.startsWith("/pipelines");

const CURRENT_WORKSPACE_STORAGE_KEY = "ordine.sidebar.currentWorkspaceId";
const ACTIVE_REMOTE_WORKSPACE_STORAGE_KEY = "ordine.sidebar.activeRemoteWorkspace";

const readStoredCurrentWorkspaceId = () =>
  browserStorage.getItem(CURRENT_WORKSPACE_STORAGE_KEY) || DEFAULT_WORKSPACE_ID;
const writeStoredCurrentWorkspaceId = (value: string) =>
  browserStorage.setItem(CURRENT_WORKSPACE_STORAGE_KEY, value);

const readStoredActiveRemoteWorkspace = (): RemoteWorkspaceBinding | null => {
  const raw = browserStorage.getItem(ACTIVE_REMOTE_WORKSPACE_STORAGE_KEY);
  if (!raw) return null;
  const parsedJson = Result.fromThrowable(
    () => JSON.parse(raw) as unknown,
    () => null,
  )();
  if (parsedJson.isErr() || !parsedJson.value) return null;
  const validated = RemoteWorkspaceBindingSchema.safeParse(parsedJson.value);

  return validated.success ? validated.data : null;
};

const writeStoredActiveRemoteWorkspace = (binding: RemoteWorkspaceBinding | null) => {
  if (!binding) {
    browserStorage.removeItem(ACTIVE_REMOTE_WORKSPACE_STORAGE_KEY);

    return;
  }
  browserStorage.setItem(ACTIVE_REMOTE_WORKSPACE_STORAGE_KEY, JSON.stringify(binding));
};

export interface SidebarSlice {
  view: SidebarViewType;
  searchOpen: boolean;
  newPipelineOpen: boolean;
  newPipelineWorkspaceVersion: number;
  currentWorkspaceId: string;
  activeRemoteWorkspace: RemoteWorkspaceBinding | null;

  handleSidebarLocationChange: (pathname: string) => void;
  handleSearchDialogOpenChange: (open: boolean) => void;
  handleSidebarMainViewButtonClick: () => void;
  handleSidebarPipelineViewButtonClick: () => void;
  handleSearchButtonClick: () => void;
  handleNewPipelineButtonClick: () => void;
  handleNewPipelineDialogOpenChange: (open: boolean) => void;
  handleNewPipelineWorkspaceReset: () => void;
  setCurrentWorkspaceId: (workspaceId: string) => void;
  setActiveRemoteWorkspace: (binding: RemoteWorkspaceBinding | null) => void;
  syncCurrentWorkspaceId: (workspaceIds: string[]) => void;
}

export const createSidebarSlice: StateCreator<SidebarSlice> = (set, get) => ({
  view: SidebarView.Main,
  searchOpen: false,
  newPipelineOpen: false,
  newPipelineWorkspaceVersion: 0,
  currentWorkspaceId: readStoredCurrentWorkspaceId(),
  activeRemoteWorkspace: readStoredActiveRemoteWorkspace(),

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
    writeStoredActiveRemoteWorkspace(null);
    set((state) => ({
      currentWorkspaceId,
      activeRemoteWorkspace: null,
      searchOpen: false,
      newPipelineOpen: false,
      newPipelineWorkspaceVersion: state.newPipelineWorkspaceVersion + 1,
    }));
  },
  setActiveRemoteWorkspace: (binding) => {
    if (!binding) {
      get().setCurrentWorkspaceId(DEFAULT_WORKSPACE_ID);

      return;
    }
    writeStoredCurrentWorkspaceId(binding.id);
    writeStoredActiveRemoteWorkspace(binding);
    set((state) => ({
      currentWorkspaceId: binding.id,
      activeRemoteWorkspace: binding,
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
