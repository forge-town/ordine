import { useEffect, useMemo, useState, type ChangeEvent, type KeyboardEvent } from "react";
import { useNavigate, useRouterState } from "@tanstack/react-router";
import { useCreate, useList } from "@refinedev/core";
import { ResultAsync } from "neverthrow";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import { Check, ChevronDown, FolderKanban, Loader2, Plus } from "lucide-react";
import type { Workspace } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Skeleton } from "@repo/ui/skeleton";
import { Input } from "@repo/ui/input";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/dialog";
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
import { useSidebarStore } from "../../store/sidebarStore";

const WORKSPACE_RESOURCE = "workspaces";

export interface WorkspaceSwitcherProps {
  compact?: boolean;
}

export const WorkspaceSwitcher = ({ compact = false }: WorkspaceSwitcherProps) => {
  const { t } = useTranslation();
  const [createOpen, setCreateOpen] = useState(false);
  const [workspaceName, setWorkspaceName] = useState("");
  const [createError, setCreateError] = useState<string | null>(null);
  const store = useSidebarStore();
  const navigate = useNavigate();
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  const currentWorkspaceId = useStore(store, (state) => state.currentWorkspaceId);
  const setCurrentWorkspaceId = useStore(store, (state) => state.setCurrentWorkspaceId);
  const syncCurrentWorkspaceId = useStore(store, (state) => state.syncCurrentWorkspaceId);
  const { result, query } = useList<Workspace>({ resource: WORKSPACE_RESOURCE });
  const { mutateAsync: createWorkspace, mutation } = useCreate<Workspace>();
  const workspaces = result.data;
  const workspaceIds = useMemo(() => workspaces.map((workspace) => workspace.id), [workspaces]);
  const currentWorkspace = workspaces.find((workspace) => workspace.id === currentWorkspaceId);
  const currentWorkspaceName =
    currentWorkspace?.id === "default" && currentWorkspace.name === "Default"
      ? t("nav.defaultWorkspace")
      : (currentWorkspace?.name ?? t("nav.selectWorkspace"));

  useEffect(() => {
    if (query.isSuccess && !query.isFetching) syncCurrentWorkspaceId(workspaceIds);
  }, [workspaceIds, query.isFetching, query.isSuccess, syncCurrentWorkspaceId]);

  const selectWorkspace = (id: string) => {
    if (id === currentWorkspaceId) return;
    setCurrentWorkspaceId(id);
    if (pathname.startsWith("/canvas") || /^\/pipelines\/operations\/.+/.test(pathname))
      void navigate({ to: "/pipelines" });
  };

  const handleCreateWorkspace = async () => {
    const name = workspaceName.trim();
    if (!name) {
      setCreateError(t("nav.workspaceNameRequired", { defaultValue: "Enter a workspace name" }));

      return;
    }

    const createResult = await ResultAsync.fromPromise(
      createWorkspace({
        resource: WORKSPACE_RESOURCE,
        values: { name, description: "" },
      }),
      () => "create-workspace-failed" as const,
    );
    if (createResult.isErr()) {
      setCreateError(
        t("nav.createWorkspaceFailed", { defaultValue: "Could not create the workspace" }),
      );

      return;
    }

    const workspace = createResult.value.data as Workspace;
    await query.refetch();
    selectWorkspace(workspace.id);
    setCreateOpen(false);
    setWorkspaceName("");
    setCreateError(null);
  };

  const handleNewWorkspaceClick = () => {
    setCreateError(null);
    setCreateOpen(true);
  };
  const handleCreateOpenChange = (open: boolean) => {
    setCreateOpen(open);
    if (!open) {
      setWorkspaceName("");
      setCreateError(null);
    }
  };
  const handleWorkspaceNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    setWorkspaceName(event.target.value);
    if (createError) setCreateError(null);
  };
  const handleWorkspaceNameKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") void handleCreateWorkspace();
  };
  const handleCreateCancelClick = () => setCreateOpen(false);
  const handleCreateSubmitClick = () => void handleCreateWorkspace();

  return (
    <div className={cn(compact ? "min-w-0 flex-1" : "py-2")}>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t("nav.workspaces", { defaultValue: "Workspaces" })}
          render={
            <SidebarMenuButton
              className={cn(
                "group/workspace w-full rounded-lg data-open:bg-sidebar-accent group-data-[collapsible=icon]/sidebar:justify-center group-data-[collapsible=icon]/sidebar:p-0!",
                compact ? "h-8 gap-2 px-1.5" : "h-9",
              )}
              tooltip={currentWorkspaceName}
            />
          }
        >
          {compact ? (
            <OrdineMark className="size-[17px] shrink-0 text-foreground" />
          ) : (
            <FolderKanban />
          )}
          {query.isLoading ? (
            <Skeleton className="h-3 w-24 bg-foreground/10 group-data-[collapsible=icon]/sidebar:hidden" />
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
          <ChevronDown className="ml-auto transition-transform duration-150 ease-out group-data-open/workspace:rotate-180 group-data-[collapsible=icon]/sidebar:hidden motion-reduce:transition-none" />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          align="start"
          className="min-w-52 max-w-[calc(100vw-2rem)] rounded-xl p-1.5 shadow-lg [&_[data-slot=dropdown-menu-item]]:min-h-8 [&_[data-slot=dropdown-menu-item]]:px-2"
          exitTransition={{ type: "tween", duration: 0.085, ease: "easeIn" }}
          sideOffset={6}
          transition={{ type: "tween", duration: 0.13, ease: "easeOut" }}
        >
          <DropdownMenuGroup>
            <DropdownMenuLabel>
              {t("nav.workspaces", { defaultValue: "Workspaces" })}
            </DropdownMenuLabel>
            {workspaces.map((workspace) => {
              const handleWorkspaceClick = () => selectWorkspace(workspace.id);

              return (
                <DropdownMenuItem key={workspace.id} onClick={handleWorkspaceClick}>
                  <FolderKanban />
                  <span className="truncate">
                    {workspace.id === "default" && workspace.name === "Default"
                      ? t("nav.defaultWorkspace")
                      : workspace.name}
                  </span>
                  {workspace.id === currentWorkspaceId && <Check className="ml-auto" />}
                </DropdownMenuItem>
              );
            })}
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          <DropdownMenuItem disabled={mutation.isPending} onClick={handleNewWorkspaceClick}>
            <Plus />
            {t("nav.newWorkspace", { defaultValue: "New workspace" })}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <Dialog open={createOpen} onOpenChange={handleCreateOpenChange}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{t("nav.newWorkspace", { defaultValue: "New workspace" })}</DialogTitle>
            <DialogDescription>
              {t("nav.newWorkspaceDescription", {
                defaultValue: "Create a workspace to organize your pipelines.",
              })}
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-2">
            <Input
              autoFocus
              aria-describedby={createError ? "workspace-name-error" : undefined}
              aria-invalid={createError ? true : undefined}
              aria-label={t("nav.workspaceName", { defaultValue: "Workspace name" })}
              placeholder={t("nav.workspaceName", { defaultValue: "Workspace name" })}
              value={workspaceName}
              onChange={handleWorkspaceNameChange}
              onKeyDown={handleWorkspaceNameKeyDown}
            />
            {createError && (
              <p className="text-sm text-destructive" id="workspace-name-error" role="alert">
                {createError}
              </p>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={handleCreateCancelClick}>
              {t("common.cancel")}
            </Button>
            <Button disabled={mutation.isPending} onClick={handleCreateSubmitClick}>
              {mutation.isPending && <Loader2 className="animate-spin" />}
              {t("common.create", { defaultValue: "Create" })}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};
