import type { ReactNode } from "react";
import { useStore } from "zustand";
import { useWorkspaceScopeKey } from "../../hooks/useWorkspace";
import { workspaceTabsStore } from "../../store/workspaceTabsStore";
import { WorkspaceEmptyState } from "./WorkspaceEmptyState";

export interface WorkspaceContentPaneProps {
  children: ReactNode;
}

export const WorkspaceContentPane = ({ children }: WorkspaceContentPaneProps) => {
  const tabScopeKey = useWorkspaceScopeKey();
  const isWorkspaceEmpty = useStore(workspaceTabsStore, (state) =>
    Boolean(state.emptyByWorkspace[tabScopeKey]),
  );

  if (isWorkspaceEmpty) {
    return <WorkspaceEmptyState />;
  }

  return <>{children}</>;
};
