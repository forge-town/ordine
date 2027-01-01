import { useState, type ChangeEvent, type KeyboardEvent } from "react";
import { Result, ResultAsync } from "neverthrow";
import { useTranslation } from "react-i18next";
import { CheckCircle2, FolderKanban, Globe, Loader2, Plug } from "lucide-react";
import type {
  ProbeRemoteWorkspaceResponse,
  RemoteWorkspaceBinding,
  Workspace,
} from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { ChoiceSelect } from "@repo/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@repo/ui/dialog";
import { cn } from "@repo/ui/lib/utils";
import type { createRemoteWorkspacesClient } from "./remoteWorkspacesClient";

type RemoteClient = ReturnType<typeof createRemoteWorkspacesClient>;
type WorkspaceCreateMode = "local" | "remote";

const formatRemoteHost = (remoteUrl: string): string => {
  const parsed = Result.fromThrowable(
    () => new URL(remoteUrl),
    () => null,
  )();
  if (parsed.isErr() || !parsed.value) return remoteUrl;

  return parsed.value.host;
};

export interface CreateWorkspaceDialogProps {
  open: boolean;
  isCreatingLocal: boolean;
  remoteClient: RemoteClient | null;
  remoteOnly?: boolean;
  onOpenChange: (open: boolean) => void;
  onCreateLocal: (name: string) => Promise<Workspace>;
  onCreatedRemote: (binding: RemoteWorkspaceBinding) => void;
}

export const CreateWorkspaceDialog = ({
  open,
  isCreatingLocal,
  remoteClient,
  remoteOnly = false,
  onOpenChange,
  onCreateLocal,
  onCreatedRemote,
}: CreateWorkspaceDialogProps) => {
  const { t } = useTranslation();
  const initialMode: WorkspaceCreateMode = remoteOnly ? "remote" : "local";
  const [mode, setMode] = useState<WorkspaceCreateMode>(initialMode);
  const [workspaceName, setWorkspaceName] = useState("");
  const [remoteUrl, setRemoteUrl] = useState("");
  const [remoteApiKey, setRemoteApiKey] = useState("");
  const [remoteDisplayName, setRemoteDisplayName] = useState("");
  const [selectedRemoteWorkspaceId, setSelectedRemoteWorkspaceId] = useState("default");
  const [probeResult, setProbeResult] = useState<ProbeRemoteWorkspaceResponse | null>(null);
  const [isProbing, setIsProbing] = useState(false);
  const [isSavingRemote, setIsSavingRemote] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const resetForm = () => {
    setMode(initialMode);
    setWorkspaceName("");
    setRemoteUrl("");
    setRemoteApiKey("");
    setRemoteDisplayName("");
    setSelectedRemoteWorkspaceId("default");
    setProbeResult(null);
    setIsProbing(false);
    setIsSavingRemote(false);
    setErrorMessage(null);
  };

  const handleOpenChange = (nextOpen: boolean) => {
    onOpenChange(nextOpen);
    if (!nextOpen) resetForm();
  };

  const formatCandidateName = (candidate: { id: string; name: string }) =>
    candidate.id === "default" && candidate.name === "Default"
      ? t("nav.defaultWorkspace")
      : candidate.name;

  const handleCreateLocal = async () => {
    const name = workspaceName.trim();
    if (!name) {
      setErrorMessage(t("nav.workspaceNameRequired", { defaultValue: "Enter a workspace name" }));

      return;
    }

    const createResult = await ResultAsync.fromPromise(
      onCreateLocal(name),
      () => "create-workspace-failed" as const,
    );
    if (createResult.isErr()) {
      setErrorMessage(
        t("nav.createWorkspaceFailed", { defaultValue: "Could not create the workspace" }),
      );

      return;
    }

    handleOpenChange(false);
  };

  const handleProbeRemote = async () => {
    if (!remoteClient) return;
    const trimmedUrl = remoteUrl.trim();
    const trimmedKey = remoteApiKey.trim();
    if (!trimmedUrl) {
      setErrorMessage(t("nav.remoteUrlRequired", { defaultValue: "请输入远程 Ordine 地址" }));

      return;
    }
    if (!trimmedKey) {
      setErrorMessage(
        t("nav.remoteApiKeyRequired", { defaultValue: "请输入远程 Ordine 的 API 密钥" }),
      );

      return;
    }

    setErrorMessage(null);
    setIsProbing(true);
    const result = await remoteClient.probe({ remoteUrl: trimmedUrl, apiKey: trimmedKey });
    setIsProbing(false);
    if (result.isErr()) {
      setProbeResult(null);
      setErrorMessage(result.error);

      return;
    }

    const data = result.value;
    const firstWorkspace = data.workspaces[0] ?? {
      id: "default",
      name: "Default",
      description: "",
    };
    setProbeResult(data);
    setSelectedRemoteWorkspaceId(firstWorkspace.id);
    if (!remoteDisplayName.trim()) {
      setRemoteDisplayName(
        `${formatRemoteHost(data.remoteUrl)} · ${formatCandidateName(firstWorkspace)}`,
      );
    }
  };

  const handleRemoteWorkspaceChange = (nextId: string) => {
    setSelectedRemoteWorkspaceId(nextId);
    if (!probeResult) return;
    const picked = probeResult.workspaces.find((item) => item.id === nextId);
    if (picked) {
      setRemoteDisplayName(
        `${formatRemoteHost(probeResult.remoteUrl)} · ${formatCandidateName(picked)}`,
      );
    }
  };

  const handleBindRemote = async () => {
    if (!remoteClient || !probeResult) return;
    const name = remoteDisplayName.trim();
    if (!name) {
      setErrorMessage(t("nav.workspaceNameRequired", { defaultValue: "Enter a workspace name" }));

      return;
    }

    const selected = probeResult.workspaces.find((item) => item.id === selectedRemoteWorkspaceId);
    setErrorMessage(null);
    setIsSavingRemote(true);
    const created = await remoteClient.create({
      name,
      remoteUrl: probeResult.remoteUrl,
      apiKey: remoteApiKey.trim(),
      remoteWorkspaceId: selectedRemoteWorkspaceId,
      remoteWorkspaceName: selected?.name ?? selectedRemoteWorkspaceId,
      remoteInstanceId: probeResult.instanceId,
    });
    setIsSavingRemote(false);
    if (created.isErr()) {
      setErrorMessage(created.error);

      return;
    }

    onCreatedRemote(created.value);
    handleOpenChange(false);
  };

  const handleWorkspaceNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    setWorkspaceName(event.target.value);
    if (errorMessage) setErrorMessage(null);
  };

  const handleWorkspaceNameKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter") void handleCreateLocal();
  };

  const handleRemoteUrlChange = (event: ChangeEvent<HTMLInputElement>) => {
    setRemoteUrl(event.target.value);
    setProbeResult(null);
    if (errorMessage) setErrorMessage(null);
  };

  const handleRemoteApiKeyChange = (event: ChangeEvent<HTMLInputElement>) => {
    setRemoteApiKey(event.target.value);
    setProbeResult(null);
    if (errorMessage) setErrorMessage(null);
  };

  const handleRemoteDisplayNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    setRemoteDisplayName(event.target.value);
    if (errorMessage) setErrorMessage(null);
  };

  const handleSelectLocalMode = () => {
    setMode("local");
    setErrorMessage(null);
  };

  const handleSelectRemoteMode = () => {
    setMode("remote");
    setErrorMessage(null);
  };

  const handleProbeButtonClick = () => {
    void handleProbeRemote();
  };

  const handleCancelClick = () => {
    handleOpenChange(false);
  };

  const handleCreateLocalClick = () => {
    void handleCreateLocal();
  };

  const handleBindRemoteClick = () => {
    void handleBindRemote();
  };

  const workspaceOptions = (probeResult?.workspaces ?? []).map((item) => ({
    value: item.id,
    label: formatCandidateName(item),
  }));

  const isBusy = isCreatingLocal || isProbing || isSavingRemote;

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {remoteOnly
              ? t("nav.connectRemoteWorkspace", { defaultValue: "接入远程服务器" })
              : t("nav.newWorkspace", { defaultValue: "New workspace" })}
          </DialogTitle>
          <DialogDescription>
            {mode === "local"
              ? t("nav.newWorkspaceDescription", {
                  defaultValue: "Create a workspace to organize your pipelines.",
                })
              : t("nav.remoteWorkspaceDescription", {
                  defaultValue:
                    "通过 Relay、Tailscale 或 HTTPS 地址连接远程 Ordine，切换后可直接操作远端流水线与运行时。",
                })}
          </DialogDescription>
        </DialogHeader>

        {remoteClient && !remoteOnly && (
          <div className="grid grid-cols-2 gap-1 rounded-lg bg-muted p-1">
            <Button
              className={cn(
                "h-8 justify-center gap-1.5 text-xs",
                mode === "local"
                  ? "bg-background text-foreground shadow-xs hover:bg-background"
                  : "text-muted-foreground hover:text-foreground",
              )}
              size="sm"
              type="button"
              variant="ghost"
              onClick={handleSelectLocalMode}
            >
              <FolderKanban className="size-3.5" />
              {t("nav.localWorkspaceMode", { defaultValue: "本地工作区" })}
            </Button>
            <Button
              className={cn(
                "h-8 justify-center gap-1.5 text-xs",
                mode === "remote"
                  ? "bg-background text-foreground shadow-xs hover:bg-background"
                  : "text-muted-foreground hover:text-foreground",
              )}
              size="sm"
              type="button"
              variant="ghost"
              onClick={handleSelectRemoteMode}
            >
              <Globe className="size-3.5" />
              {t("nav.remoteWorkspaceMode", { defaultValue: "绑定远程工作区" })}
            </Button>
          </div>
        )}

        {mode === "local" ? (
          <div className="space-y-2">
            <Input
              autoFocus
              aria-describedby={errorMessage ? "workspace-create-error" : undefined}
              aria-invalid={errorMessage ? true : undefined}
              aria-label={t("nav.workspaceName", { defaultValue: "Workspace name" })}
              placeholder={t("nav.workspaceName", { defaultValue: "Workspace name" })}
              value={workspaceName}
              onChange={handleWorkspaceNameChange}
              onKeyDown={handleWorkspaceNameKeyDown}
            />
          </div>
        ) : (
          <div className="space-y-3">
            <div className="space-y-1.5">
              <label className="text-xs font-medium text-foreground" htmlFor="remote-workspace-url">
                {t("nav.remoteOrdineUrl", { defaultValue: "远程 Ordine 地址" })}
              </label>
              <Input
                autoFocus
                id="remote-workspace-url"
                placeholder="https://relay.ordine.ai/nodes/hellomac-mini 或 https://host.ts.net"
                value={remoteUrl}
                onChange={handleRemoteUrlChange}
              />
            </div>

            <div className="space-y-1.5">
              <label
                className="text-xs font-medium text-foreground"
                htmlFor="remote-workspace-api-key"
              >
                {t("nav.remoteOrdineApiKey", { defaultValue: "远程 API 密钥" })}
              </label>
              <Input
                autoComplete="off"
                id="remote-workspace-api-key"
                placeholder="ord_sk_..."
                type="password"
                value={remoteApiKey}
                onChange={handleRemoteApiKeyChange}
              />
            </div>

            <Button
              className="w-full"
              disabled={isProbing || !remoteUrl.trim() || !remoteApiKey.trim()}
              size="sm"
              type="button"
              variant="outline"
              onClick={handleProbeButtonClick}
            >
              {isProbing ? <Loader2 className="animate-spin" /> : <Plug className="size-3.5" />}
              {t("nav.testRemoteConnection", { defaultValue: "连接并拉取远程工作区" })}
            </Button>

            {probeResult && (
              <div className="space-y-3 rounded-lg border border-emerald-500/25 bg-emerald-500/[0.06] p-3">
                <div className="flex items-start gap-2 text-xs text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="mt-0.5 size-3.5 shrink-0" />
                  <div className="min-w-0">
                    <p className="font-medium">
                      {t("nav.remoteConnectedTo", {
                        defaultValue: "已连接 {{host}}",
                        host: formatRemoteHost(probeResult.remoteUrl),
                      })}
                    </p>
                    <p className="text-[11px] opacity-80">
                      {probeResult.localAgentRuntimeIds.length > 0
                        ? t("nav.remoteDetectedRuntimes", {
                            defaultValue: "远端可用运行时：{{runtimes}}",
                            runtimes: probeResult.localAgentRuntimeIds.join("、"),
                          })
                        : t("nav.remoteWorkspacesLoaded", {
                            defaultValue: "已获取 {{count}} 个远程工作区",
                            count: probeResult.workspaces.length,
                          })}
                    </p>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-foreground">
                    {t("nav.selectRemoteWorkspace", { defaultValue: "绑定目标工作区" })}
                  </span>
                  <ChoiceSelect
                    aria-label={t("nav.selectRemoteWorkspace", {
                      defaultValue: "绑定目标工作区",
                    })}
                    className="w-full bg-background"
                    options={workspaceOptions}
                    value={selectedRemoteWorkspaceId}
                    onValueChange={handleRemoteWorkspaceChange}
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    className="text-xs font-medium text-foreground"
                    htmlFor="remote-workspace-display-name"
                  >
                    {t("nav.remoteDisplayName", { defaultValue: "本机显示名称" })}
                  </label>
                  <Input
                    className="bg-background"
                    id="remote-workspace-display-name"
                    placeholder={t("nav.workspaceName", { defaultValue: "Workspace name" })}
                    value={remoteDisplayName}
                    onChange={handleRemoteDisplayNameChange}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {errorMessage && (
          <p className="text-sm text-destructive" id="workspace-create-error" role="alert">
            {errorMessage}
          </p>
        )}

        <DialogFooter>
          <Button disabled={isBusy} variant="outline" onClick={handleCancelClick}>
            {t("common.cancel")}
          </Button>
          {mode === "local" ? (
            <Button disabled={isCreatingLocal} onClick={handleCreateLocalClick}>
              {isCreatingLocal && <Loader2 className="animate-spin" />}
              {t("common.create", { defaultValue: "Create" })}
            </Button>
          ) : (
            <Button
              disabled={!probeResult || isSavingRemote || !remoteDisplayName.trim()}
              onClick={handleBindRemoteClick}
            >
              {isSavingRemote && <Loader2 className="animate-spin" />}
              {t("nav.bindAndSwitch", { defaultValue: "绑定并切换" })}
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
};
