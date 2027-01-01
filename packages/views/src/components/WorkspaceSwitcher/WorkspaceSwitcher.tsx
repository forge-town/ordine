import { useCallback, useEffect, useMemo, useState, type MouseEvent } from "react";
import { useNavigate } from "@tanstack/react-router";
import { useCreate, useList } from "@refinedev/core";
import { Result } from "neverthrow";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { Check, ChevronDown, FolderKanban, Globe, LogOut, Plus, Trash2 } from "lucide-react";
import type { RemoteWorkspaceBinding, Workspace } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Skeleton } from "@repo/ui/skeleton";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui/dropdown-menu";
import { OrdineMark } from "@repo/ui/ordine-mark";
import { SidebarMenuButton } from "@repo/ui/sidebar";
import { cn } from "@repo/ui/lib/utils";
import { useOptionalAgentControlStore } from "../GlobalAgentControl/GlobalAgentControlProvider";
import { useOptionalPlatform } from "../../platform";
import { useSidebarStore } from "../../store/sidebarStore";
import { workspaceTabsStore } from "../../store/workspaceTabsStore";
import { CreateWorkspaceDialog } from "./CreateWorkspaceDialog";
import { createRemoteWorkspacesClient } from "./remoteWorkspacesClient";

const WORKSPACE_RESOURCE = "workspaces";

const formatRemoteHost = (remoteUrl: string): string => {
  const parsed = Result.fromThrowable(
    () => new URL(remoteUrl),
    () => null,
  )();
  if (parsed.isErr() || !parsed.value) return remoteUrl;

  return parsed.value.host;
};

export interface WorkspaceSwitcherProps {
  compact?: boolean;
}

export const WorkspaceSwitcher = ({ compact = false }: WorkspaceSwitcherProps) => {
  const { t } = useTranslation();
  const [createOpen, setCreateOpen] = useState(false);
  const [remoteBindings, setRemoteBindings] = useState<RemoteWorkspaceBinding[]>([]);
  const [remoteLoaded, setRemoteLoaded] = useState(false);
  const platform = useOptionalPlatform();
  const isWebCloud = platform?.clientSurface === "web-cloud";
  const showLocalWorkspaces = !isWebCloud || platform?.hasLocalServer === true;
  const agentControlStore = useOptionalAgentControlStore();
  const store = useSidebarStore();
  const navigate = useNavigate();
  const currentWorkspaceId = useStore(store, (state) => state.currentWorkspaceId);
  const activeRemoteWorkspace = useStore(store, (state) => state.activeRemoteWorkspace);
  const setCurrentWorkspaceId = useStore(store, (state) => state.setCurrentWorkspaceId);
  const setActiveRemoteWorkspace = useStore(store, (state) => state.setActiveRemoteWorkspace);
  const syncCurrentWorkspaceId = useStore(store, (state) => state.syncCurrentWorkspaceId);
  const { result, query } = useList<Workspace>({ resource: WORKSPACE_RESOURCE });
  const { mutateAsync: createWorkspace, mutation } = useCreate<Workspace>();

  const remoteClient = useMemo(
    () => (platform ? createRemoteWorkspacesClient(platform) : null),
    [platform],
  );

  const loadRemoteBindings = useCallback(async () => {
    if (!remoteClient) {
      setRemoteBindings([]);
      setRemoteLoaded(true);

      return;
    }
    const response = await remoteClient.list();
    if (response.isOk()) {
      setRemoteBindings(response.value.bindings);
    }
    setRemoteLoaded(true);
  }, [remoteClient]);

  useEffect(() => {
    void loadRemoteBindings();
  }, [loadRemoteBindings]);

  const workspaces = result.data;
  const allWorkspaceIds = useMemo(
    () => [
      ...workspaces.map((workspace) => workspace.id),
      ...remoteBindings.map((item) => item.id),
    ],
    [workspaces, remoteBindings],
  );

  const currentLocalWorkspace = workspaces.find((workspace) => workspace.id === currentWorkspaceId);
  const matchedRemoteBinding =
    remoteBindings.find((binding) => binding.id === currentWorkspaceId) ?? activeRemoteWorkspace;
  const isRemoteActive = Boolean(
    activeRemoteWorkspace && matchedRemoteBinding && matchedRemoteBinding.id === currentWorkspaceId,
  );

  const currentWorkspaceName = isRemoteActive
    ? matchedRemoteBinding!.name
    : currentLocalWorkspace?.id === "default" && currentLocalWorkspace.name === "Default"
      ? t("nav.defaultWorkspace")
      : (currentLocalWorkspace?.name ?? t("nav.selectWorkspace"));

  useEffect(() => {
    if (!query.isSuccess || query.isFetching || !remoteLoaded) return;
    syncCurrentWorkspaceId(allWorkspaceIds);
  }, [allWorkspaceIds, query.isFetching, query.isSuccess, remoteLoaded, syncCurrentWorkspaceId]);

  const resetRightWorkspace = (nextWorkspaceId: string) => {
    workspaceTabsStore.getState().clearWorkspaceTabs(currentWorkspaceId);
    workspaceTabsStore.getState().clearWorkspaceTabs(nextWorkspaceId);
    agentControlStore?.getState().setDrawerOpen(false);
    void navigate({ to: "/pipelines" });
  };

  const selectLocalWorkspace = (id: string) => {
    if (id === currentWorkspaceId && !activeRemoteWorkspace) return;
    resetRightWorkspace(id);
    setCurrentWorkspaceId(id);
  };

  const selectRemoteWorkspace = (binding: RemoteWorkspaceBinding) => {
    if (activeRemoteWorkspace?.id === binding.id && currentWorkspaceId === binding.id) return;
    resetRightWorkspace(binding.id);
    setActiveRemoteWorkspace(binding);
  };

  const handleCreateLocalWorkspace = async (name: string): Promise<Workspace> => {
    const created = await createWorkspace({
      resource: WORKSPACE_RESOURCE,
      values: { name, description: "" },
    });
    const workspace = created.data as Workspace;
    await query.refetch();
    selectLocalWorkspace(workspace.id);

    return workspace;
  };

  const handleCreatedRemoteWorkspace = (binding: RemoteWorkspaceBinding) => {
    setRemoteBindings((previous) => [...previous, binding]);
    selectRemoteWorkspace(binding);
    void navigate({ to: "/pipelines" });
  };

  const handleRemoveRemoteWorkspace = async (
    event: MouseEvent<HTMLButtonElement>,
    binding: RemoteWorkspaceBinding,
  ) => {
    event.preventDefault();
    event.stopPropagation();
    if (!remoteClient) return;
    const removed = await remoteClient.remove(binding.id);
    if (removed.isErr()) return;
    setRemoteBindings((previous) => previous.filter((item) => item.id !== binding.id));
    if (currentWorkspaceId === binding.id || activeRemoteWorkspace?.id === binding.id) {
      const fallbackId = workspaces[0]?.id ?? "default";
      resetRightWorkspace(fallbackId);
      setCurrentWorkspaceId(fallbackId);
    }
  };

  const handleDropdownOpenChange = (open: boolean) => {
    if (open) void loadRemoteBindings();
  };

  const handleNewWorkspaceClick = () => {
    setCreateOpen(true);
  };

  const handleDisconnectRemoteClick = () => {
    workspaceTabsStore.getState().clearWorkspaceTabs(currentWorkspaceId);
    agentControlStore?.getState().setDrawerOpen(false);
    platform?.disconnectRemoteWorkspace?.();
  };

  const handleCreateDialogOpenChange = (nextOpen: boolean) => {
    setCreateOpen(nextOpen);
  };

  const triggerTooltip = isRemoteActive
    ? `${currentWorkspaceName} · ${formatRemoteHost(matchedRemoteBinding!.remoteUrl)}`
    : currentWorkspaceName;

  return (
    <div className={cn(compact ? "min-w-0 flex-1" : "py-2")}>
      <DropdownMenu onOpenChange={handleDropdownOpenChange}>
        <DropdownMenuTrigger
          aria-label={t("nav.workspaces", { defaultValue: "Workspaces" })}
          render={
            <SidebarMenuButton
              className={cn(
                "group/workspace w-full rounded-lg data-open:bg-sidebar-accent group-data-[collapsible=icon]/sidebar:justify-center group-data-[collapsible=icon]/sidebar:p-0!",
                compact ? "h-8 gap-2 px-1.5" : "h-9",
              )}
              tooltip={triggerTooltip}
            />
          }
        >
          {compact ? (
            <span className="relative flex shrink-0 items-center justify-center">
              <OrdineMark className="size-[19px] shrink-0 text-foreground" />
              {isRemoteActive && (
                <span
                  aria-label={t("nav.remoteWorkspaceBadge", { defaultValue: "远程工作区" })}
                  className="absolute -right-1 -bottom-0.5 size-2 rounded-full bg-emerald-500 ring-2 ring-sidebar"
                />
              )}
            </span>
          ) : isRemoteActive ? (
            <Globe className="text-emerald-600 dark:text-emerald-400" />
          ) : (
            <FolderKanban />
          )}
          {query.isLoading ? (
            <Skeleton className="h-4 w-24 bg-foreground/10 group-data-[collapsible=icon]/sidebar:hidden" />
          ) : (
            <span
              className={cn(
                "truncate text-left group-data-[collapsible=icon]/sidebar:hidden",
                compact && "text-[13.5px] font-semibold tracking-[-0.02em] text-foreground",
              )}
            >
              {currentWorkspaceName}
            </span>
          )}
          {isRemoteActive && showLocalWorkspaces && (
            <span className="shrink-0 rounded bg-emerald-500/12 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700 dark:text-emerald-300 group-data-[collapsible=icon]/sidebar:hidden">
              {t("nav.remoteShort", { defaultValue: "远程" })}
            </span>
          )}
          <ChevronDown className="ml-auto transition-transform duration-150 ease-out group-data-open/workspace:rotate-180 group-data-[collapsible=icon]/sidebar:hidden motion-reduce:transition-none" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="min-w-60 max-w-[calc(100vw-2rem)] rounded-xl p-1.5 shadow-lg [&_[data-slot=dropdown-menu-item]]:min-h-8 [&_[data-slot=dropdown-menu-item]]:px-2"
          exitTransition={{ type: "tween", duration: 0.085, ease: "easeIn" }}
          sideOffset={6}
          transition={{ type: "tween", duration: 0.13, ease: "easeOut" }}
        >
          {showLocalWorkspaces && (
            <DropdownMenuGroup>
              <DropdownMenuLabel>
                {t("nav.localWorkspaces", { defaultValue: "本地工作区" })}
              </DropdownMenuLabel>
              {workspaces.map((workspace) => {
                const handleWorkspaceClick = () => selectLocalWorkspace(workspace.id);
                const isSelected = workspace.id === currentWorkspaceId && !isRemoteActive;

                return (
                  <DropdownMenuItem key={workspace.id} onClick={handleWorkspaceClick}>
                    <FolderKanban />
                    <span className="truncate">
                      {workspace.id === "default" && workspace.name === "Default"
                        ? t("nav.defaultWorkspace")
                        : workspace.name}
                    </span>
                    {isSelected && <Check className="ml-auto" />}
                  </DropdownMenuItem>
                );
              })}
            </DropdownMenuGroup>
          )}

          {remoteBindings.length > 0 && (
            <>
              {showLocalWorkspaces && <DropdownMenuSeparator />}
              <DropdownMenuGroup>
                <DropdownMenuLabel>
                  {t("nav.remoteWorkspaces", { defaultValue: "远程工作区" })}
                </DropdownMenuLabel>
                {remoteBindings.map((binding) => {
                  const isSelected = isRemoteActive && currentWorkspaceId === binding.id;
                  const handleRemoteClick = () => selectRemoteWorkspace(binding);
                  const handleUnbindClick = (event: MouseEvent<HTMLButtonElement>) => {
                    void handleRemoveRemoteWorkspace(event, binding);
                  };

                  return (
                    <DropdownMenuItem
                      key={binding.id}
                      className="group/remote-item gap-2"
                      onClick={handleRemoteClick}
                    >
                      <Globe className="size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                      <div className="min-w-0 flex-1">
                        <div className="truncate text-sm">{binding.name}</div>
                        <div className="truncate text-[11px] text-muted-foreground">
                          {formatRemoteHost(binding.remoteUrl)}
                        </div>
                      </div>
                      {isSelected && <Check className="size-4 shrink-0" />}
                      <Button
                        aria-label={t("nav.unbindRemoteWorkspace", {
                          defaultValue: "解绑远程工作区",
                        })}
                        className="size-6 shrink-0 text-muted-foreground opacity-0 transition-opacity hover:text-destructive group-hover/remote-item:opacity-100 focus-visible:opacity-100"
                        size="icon"
                        type="button"
                        variant="ghost"
                        onClick={handleUnbindClick}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </DropdownMenuItem>
                  );
                })}
              </DropdownMenuGroup>
            </>
          )}

          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={mutation.isPending} onClick={handleNewWorkspaceClick}>
            <Plus />
            {showLocalWorkspaces
              ? t("nav.newWorkspace", { defaultValue: "New workspace" })
              : t("nav.connectRemoteWorkspace", { defaultValue: "接入远程服务器" })}
          </DropdownMenuItem>
          {!showLocalWorkspaces && platform?.disconnectRemoteWorkspace && (
            <DropdownMenuItem
              data-testid="workspace-disconnect-remote"
              onClick={handleDisconnectRemoteClick}
            >
              <LogOut />
              {t("nav.switchOrDisconnectRemote", { defaultValue: "切换 / 断开当前节点" })}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <CreateWorkspaceDialog
        isCreatingLocal={mutation.isPending}
        open={createOpen}
        remoteClient={remoteClient}
        remoteOnly={!showLocalWorkspaces}
        onCreatedRemote={handleCreatedRemoteWorkspace}
        onCreateLocal={handleCreateLocalWorkspace}
        onOpenChange={handleCreateDialogOpenChange}
      />
    </div>
  );
};
