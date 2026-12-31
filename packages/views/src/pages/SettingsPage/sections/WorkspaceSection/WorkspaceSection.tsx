import { useEffect, useState, type ChangeEvent } from "react";
import { useList, useUpdate } from "@refinedev/core";
import { FolderKanban } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import type { Workspace } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { PageHeader } from "../../../../components/PageHeader";
import { ResourceName } from "../../../../constants";
import { useSidebarStore } from "../../../../store/sidebarStore";
import { toastStore } from "../../../../store/toastStore";

export const WorkspaceSection = () => {
  const { t } = useTranslation();
  const sidebarStore = useSidebarStore();
  const currentWorkspaceId = useStore(sidebarStore, (state) =>
    state.activeRemoteWorkspace
      ? state.activeRemoteWorkspace.remoteWorkspaceId
      : state.currentWorkspaceId,
  );
  const { result: workspacesResult } = useList<Workspace>({ resource: ResourceName.workspaces });
  const { mutate: updateWorkspace } = useUpdate();
  const workspace = workspacesResult.data.find((item) => item.id === currentWorkspaceId);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const handleNameChange = (event: ChangeEvent<HTMLInputElement>) => setName(event.target.value);
  const handleDescriptionChange = (event: ChangeEvent<HTMLInputElement>) =>
    setDescription(event.target.value);

  useEffect(() => {
    if (!workspace) return;
    setName(workspace.name);
    setDescription(workspace.description);
  }, [workspace]);

  if (!workspace) {
    return (
      <div className="flex h-full flex-col overflow-hidden" data-testid="settings-workspace">
        <PageHeader
          icon={<FolderKanban className="size-[18px] text-muted-foreground" />}
          sub={t("settings.workspace.description")}
          title={t("settings.workspace.title")}
        />
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-7">
          <p className="text-xs text-muted-foreground">{t("settings.workspace.empty")}</p>
        </div>
      </div>
    );
  }

  const handleSave = () => {
    updateWorkspace(
      {
        errorNotification: false,
        id: workspace.id,
        resource: ResourceName.workspaces,
        successNotification: false,
        values: { description, name: name.trim() },
      },
      {
        onError: () =>
          toastStore.getState().addToast({
            title: t("settings.workspace.saveFailed"),
            type: "error",
          }),
        onSuccess: () =>
          toastStore.getState().addToast({
            title: t("settings.workspace.saved"),
            type: "success",
          }),
      },
    );
  };

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="settings-workspace">
      <PageHeader
        actions={
          <Button
            data-testid="settings-workspace-save"
            disabled={!name.trim()}
            size="sm"
            type="button"
            onClick={handleSave}
          >
            {t("settings.workspace.save")}
          </Button>
        }
        icon={<FolderKanban className="size-[18px] text-muted-foreground" />}
        sub={t("settings.workspace.description")}
        title={t("settings.workspace.title")}
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-7">
        <div className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="settings-workspace-name">{t("settings.workspace.name")}</Label>
            <Input
              data-testid="settings-workspace-name"
              id="settings-workspace-name"
              value={name}
              onChange={handleNameChange}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="settings-workspace-description">
              {t("settings.workspace.descriptionLabel")}
            </Label>
            <Input
              data-testid="settings-workspace-description"
              id="settings-workspace-description"
              placeholder={t("settings.workspace.descriptionPlaceholder")}
              value={description}
              onChange={handleDescriptionChange}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
