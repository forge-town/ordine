import { z } from "zod";
import { createStore, type StoreApi } from "zustand";
import { browserStorage } from "@repo/ui/lib/browserStorage";
import { safeJsonParse } from "../../lib/safeJson";

const STORAGE_KEY_PREFIX = "ordine.workspace.tabs.v2";
const MAX_OPEN_TABS = 16;

export const WorkspaceTabKindSchema = z.enum([
  "pipelines",
  "pipeline",
  "pipelineDetail",
  "jobs",
  "job",
  "schedule",
  "settings",
]);
export type WorkspaceTabKind = z.infer<typeof WorkspaceTabKindSchema>;

export const WorkspaceTabSchema = z.object({
  id: z.string().min(1),
  kind: WorkspaceTabKindSchema,
  entityId: z.string().optional(),
  path: z.string().min(1),
  title: z.string().min(1),
  pipelineId: z.string().optional(),
  isPreview: z.boolean().default(false),
});
export type WorkspaceTab = z.infer<typeof WorkspaceTabSchema>;

const StoredTabsSchema = z.array(WorkspaceTabSchema);

export const makePipelineTabId = (pipelineId: string) => `pipeline:${pipelineId}`;
export const makePipelineDetailTabId = (pipelineId: string) => `pipeline-detail:${pipelineId}`;
export const makeJobTabId = (jobId: string) => `job:${jobId}`;
export const makeRouteTabId = (kind: "pipelines" | "jobs" | "schedule" | "settings") =>
  `route:${kind}`;

const storageKeyForWorkspace = (workspaceId: string) => `${STORAGE_KEY_PREFIX}:${workspaceId}`;

const readPersistedTabs = (workspaceId: string): WorkspaceTab[] => {
  const raw = browserStorage.getItem(storageKeyForWorkspace(workspaceId));
  if (!raw) return [];
  const parsed = safeJsonParse<unknown>(raw);
  if (parsed.isErr()) return [];
  const validated = StoredTabsSchema.safeParse(parsed.value);

  return validated.success ? validated.data.slice(0, MAX_OPEN_TABS) : [];
};

const persistTabs = (workspaceId: string, tabs: readonly WorkspaceTab[]) => {
  browserStorage.setItem(storageKeyForWorkspace(workspaceId), JSON.stringify(tabs));
};

export interface ActiveJobTabSeed {
  id: string;
  pipelineId: string;
  pipelineName: string;
}

export type OpenTabInput = Omit<WorkspaceTab, "isPreview">;

export interface WorkspaceTabsState {
  tabsByWorkspace: Record<string, WorkspaceTab[]>;
  hydratedWorkspaces: Record<string, boolean>;
  dismissedJobIdsByWorkspace: Record<string, string[]>;
  hydrateWorkspace: (workspaceId: string) => void;
  openTab: (workspaceId: string, tab: OpenTabInput, options?: { preview?: boolean }) => void;
  pinTab: (workspaceId: string, tabId: string) => void;
  closeTab: (workspaceId: string, tabId: string) => WorkspaceTab | null;
  closeOtherTabs: (workspaceId: string, tabId: string) => WorkspaceTab | null;
  closeTabsToRight: (workspaceId: string, tabId: string) => WorkspaceTab | null;
  clearWorkspaceTabs: (workspaceId: string) => void;
  syncActiveJobs: (workspaceId: string, activeJobs: readonly ActiveJobTabSeed[]) => void;
  syncPipelineTitles: (workspaceId: string, titlesById: ReadonlyMap<string, string>) => void;
}

export type WorkspaceTabsStore = StoreApi<WorkspaceTabsState>;

export const createWorkspaceTabsStore = (): WorkspaceTabsStore =>
  createStore<WorkspaceTabsState>()((set, get) => ({
    tabsByWorkspace: {},
    hydratedWorkspaces: {},
    dismissedJobIdsByWorkspace: {},

    hydrateWorkspace: (workspaceId) => {
      if (!workspaceId || get().hydratedWorkspaces[workspaceId]) return;
      const persisted = readPersistedTabs(workspaceId);
      set((state) => {
        const existing = state.tabsByWorkspace[workspaceId] ?? [];
        const existingIds = new Set(existing.map((tab) => tab.id));
        const merged = [...persisted.filter((tab) => !existingIds.has(tab.id)), ...existing].slice(
          -MAX_OPEN_TABS,
        );

        return {
          hydratedWorkspaces: { ...state.hydratedWorkspaces, [workspaceId]: true },
          tabsByWorkspace: { ...state.tabsByWorkspace, [workspaceId]: merged },
        };
      });
    },

    openTab: (workspaceId, tab, options) => {
      if (!workspaceId) return;
      const asPreview = options?.preview ?? true;
      set((state) => {
        const current = state.tabsByWorkspace[workspaceId] ?? [];
        const existingIndex = current.findIndex((item) => item.id === tab.id);
        const dismissed = state.dismissedJobIdsByWorkspace[workspaceId] ?? [];
        const nextDismissed =
          tab.kind === "job" && tab.entityId
            ? dismissed.filter((id) => id !== tab.entityId)
            : dismissed;

        if (existingIndex >= 0) {
          const existing = current[existingIndex];
          const nextIsPreview = asPreview ? Boolean(existing?.isPreview) : false;
          if (
            existing &&
            existing.title === tab.title &&
            existing.path === tab.path &&
            existing.pipelineId === tab.pipelineId &&
            existing.isPreview === nextIsPreview &&
            nextDismissed.length === dismissed.length
          ) {
            return state;
          }
          const updated = current.map((item, idx) =>
            idx === existingIndex ? { ...item, ...tab, isPreview: nextIsPreview } : item,
          );
          persistTabs(workspaceId, updated);

          return {
            tabsByWorkspace: { ...state.tabsByWorkspace, [workspaceId]: updated },
            dismissedJobIdsByWorkspace: {
              ...state.dismissedJobIdsByWorkspace,
              [workspaceId]: nextDismissed,
            },
          };
        }

        const nextEntry: WorkspaceTab = { ...tab, isPreview: asPreview };

        // VS Code preview tab semantics: single-click navigation replaces the current unpinned
        // (italic) preview tab in place; once pinned (double-click), new navigation opens a new tab.
        const previewIndex = asPreview ? current.findIndex((item) => item.isPreview) : -1;
        const nextTabs =
          previewIndex >= 0
            ? current.map((item, idx) => (idx === previewIndex ? nextEntry : item))
            : [...current, nextEntry].slice(-MAX_OPEN_TABS);

        persistTabs(workspaceId, nextTabs);

        return {
          tabsByWorkspace: { ...state.tabsByWorkspace, [workspaceId]: nextTabs },
          dismissedJobIdsByWorkspace: {
            ...state.dismissedJobIdsByWorkspace,
            [workspaceId]: nextDismissed,
          },
        };
      });
    },

    pinTab: (workspaceId, tabId) => {
      if (!workspaceId) return;
      set((state) => {
        const current = state.tabsByWorkspace[workspaceId] ?? [];
        const target = current.find((tab) => tab.id === tabId);
        if (!target || !target.isPreview) return state;

        const nextTabs = current.map((tab) =>
          tab.id === tabId ? { ...tab, isPreview: false } : tab,
        );
        persistTabs(workspaceId, nextTabs);

        return {
          tabsByWorkspace: { ...state.tabsByWorkspace, [workspaceId]: nextTabs },
        };
      });
    },

    closeTab: (workspaceId, tabId) => {
      if (!workspaceId) return null;
      const current = get().tabsByWorkspace[workspaceId] ?? [];
      const index = current.findIndex((tab) => tab.id === tabId);
      if (index < 0) return null;

      const closing = current[index];
      const nextTabs = current.filter((tab) => tab.id !== tabId);
      const fallback = nextTabs[index] ?? nextTabs[index - 1] ?? null;

      set((state) => {
        const dismissed = state.dismissedJobIdsByWorkspace[workspaceId] ?? [];
        const nextDismissed =
          closing?.kind === "job" && closing.entityId && !dismissed.includes(closing.entityId)
            ? [...dismissed, closing.entityId]
            : dismissed;
        persistTabs(workspaceId, nextTabs);

        return {
          tabsByWorkspace: { ...state.tabsByWorkspace, [workspaceId]: nextTabs },
          dismissedJobIdsByWorkspace: {
            ...state.dismissedJobIdsByWorkspace,
            [workspaceId]: nextDismissed,
          },
        };
      });

      return fallback;
    },

    closeOtherTabs: (workspaceId, tabId) => {
      if (!workspaceId) return null;
      const current = get().tabsByWorkspace[workspaceId] ?? [];
      const target = current.find((tab) => tab.id === tabId);
      if (!target) return null;

      const closingJobIds = current
        .filter((tab) => tab.id !== tabId && tab.kind === "job" && tab.entityId)
        .map((tab) => tab.entityId!);
      const nextTabs = [target];

      set((state) => {
        const dismissed = new Set(state.dismissedJobIdsByWorkspace[workspaceId] ?? []);
        for (const id of closingJobIds) dismissed.add(id);
        persistTabs(workspaceId, nextTabs);

        return {
          tabsByWorkspace: { ...state.tabsByWorkspace, [workspaceId]: nextTabs },
          dismissedJobIdsByWorkspace: {
            ...state.dismissedJobIdsByWorkspace,
            [workspaceId]: [...dismissed],
          },
        };
      });

      return target;
    },

    closeTabsToRight: (workspaceId, tabId) => {
      if (!workspaceId) return null;
      const current = get().tabsByWorkspace[workspaceId] ?? [];
      const index = current.findIndex((tab) => tab.id === tabId);
      if (index < 0 || index === current.length - 1) return current[index] ?? null;

      const nextTabs = current.slice(0, index + 1);
      const closingJobIds = current
        .slice(index + 1)
        .filter((tab) => tab.kind === "job" && tab.entityId)
        .map((tab) => tab.entityId!);

      set((state) => {
        const dismissed = new Set(state.dismissedJobIdsByWorkspace[workspaceId] ?? []);
        for (const id of closingJobIds) dismissed.add(id);
        persistTabs(workspaceId, nextTabs);

        return {
          tabsByWorkspace: { ...state.tabsByWorkspace, [workspaceId]: nextTabs },
          dismissedJobIdsByWorkspace: {
            ...state.dismissedJobIdsByWorkspace,
            [workspaceId]: [...dismissed],
          },
        };
      });

      return current[index] ?? null;
    },

    clearWorkspaceTabs: (workspaceId) => {
      if (!workspaceId) return;
      browserStorage.removeItem(storageKeyForWorkspace(workspaceId));
      set((state) => ({
        tabsByWorkspace: { ...state.tabsByWorkspace, [workspaceId]: [] },
        hydratedWorkspaces: { ...state.hydratedWorkspaces, [workspaceId]: true },
        dismissedJobIdsByWorkspace: { ...state.dismissedJobIdsByWorkspace, [workspaceId]: [] },
      }));
    },

    syncActiveJobs: (workspaceId, activeJobs) => {
      if (!workspaceId || activeJobs.length === 0) return;
      set((state) => {
        const current = state.tabsByWorkspace[workspaceId] ?? [];
        const dismissed = new Set(state.dismissedJobIdsByWorkspace[workspaceId] ?? []);
        const byId = new Map(current.map((tab) => [tab.id, tab]));

        const appended: WorkspaceTab[] = [];
        const updatedMap = new Map<string, WorkspaceTab>();

        for (const job of activeJobs) {
          const tabId = makeJobTabId(job.id);
          const existing = byId.get(tabId);
          if (existing) {
            if (existing.title !== job.pipelineName || existing.pipelineId !== job.pipelineId) {
              updatedMap.set(tabId, {
                ...existing,
                title: job.pipelineName,
                pipelineId: job.pipelineId,
              });
            }
          } else if (!dismissed.has(job.id)) {
            appended.push({
              id: tabId,
              kind: "job",
              entityId: job.id,
              path: `/pipelines/jobs/${job.id}`,
              title: job.pipelineName,
              pipelineId: job.pipelineId,
              isPreview: false,
            });
          }
        }

        if (appended.length === 0 && updatedMap.size === 0) {
          return state;
        }

        const nextTabs = [
          ...current.map((tab) => updatedMap.get(tab.id) ?? tab),
          ...appended,
        ].slice(-MAX_OPEN_TABS);
        persistTabs(workspaceId, nextTabs);

        return {
          tabsByWorkspace: { ...state.tabsByWorkspace, [workspaceId]: nextTabs },
        };
      });
    },

    syncPipelineTitles: (workspaceId, titlesById) => {
      if (!workspaceId || titlesById.size === 0) return;
      set((state) => {
        const current = state.tabsByWorkspace[workspaceId] ?? [];
        const hasChanges = current.some((tab) => {
          if ((tab.kind !== "pipeline" && tab.kind !== "pipelineDetail") || !tab.entityId) {
            return false;
          }
          const latest = titlesById.get(tab.entityId);

          return Boolean(latest && latest !== tab.title);
        });
        if (!hasChanges) return state;

        const nextTabs = current.map((tab) => {
          if ((tab.kind !== "pipeline" && tab.kind !== "pipelineDetail") || !tab.entityId) {
            return tab;
          }
          const latest = titlesById.get(tab.entityId);

          return latest ? { ...tab, title: latest } : tab;
        });
        persistTabs(workspaceId, nextTabs);

        return {
          tabsByWorkspace: { ...state.tabsByWorkspace, [workspaceId]: nextTabs },
        };
      });
    },
  }));

export const workspaceTabsStore = createWorkspaceTabsStore();
