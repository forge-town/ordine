import { useEffect, useState, type ChangeEvent } from "react";
import { useList, useUpdate } from "@refinedev/core";
import { useTranslation } from "react-i18next";
import { useStore } from "zustand";
import type { Workspace } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { ResourceName } from "../../../../constants";
import { useSidebarStore } from "../../../../store/sidebarStore";
import { toastStore } from "../../../../store/toastStore";
import { SectionHeader } from "../../SectionHeader";

export const WorkspaceSection = () => {
  const { t } = useTranslation();
  const sidebarStore = useSidebarStore();
  const currentWorkspaceId = useStore(sidebarStore, (state) => state.currentWorkspaceId);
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
      <div className="space-y-5" data-testid="settings-workspace">
        <SectionHeader
          description={t("settings.workspace.description")}
          title={t("settings.workspace.title")}
        />
        <p className="text-xs text-muted-foreground">{t("settings.workspace.empty")}</p>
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
    <div className="space-y-5" data-testid="settings-workspace">
      <SectionHeader
        description={t("settings.workspace.description")}
        title={t("settings.workspace.title")}
      />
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
      <Button
        data-testid="settings-workspace-save"
        disabled={!name.trim()}
        type="button"
        onClick={handleSave}
      >
        {t("settings.workspace.save")}
      </Button>
    </div>
  );
};
