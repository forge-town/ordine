import { useState, type ChangeEvent, type FormEvent } from "react";
import { ResultAsync } from "neverthrow";
import { Button } from "@repo/ui/button";
import { Card } from "@repo/ui/card";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { OrdineMark } from "@repo/ui/ordine-mark";
import { probeRemoteWebServer } from "./createRemoteWebPlatform";
import { remoteWebStore, type RemoteWebServer } from "./remoteWebStore";

export interface RemoteWebConnectGateProps {
  requestedRemote?: string | null;
  servers: readonly RemoteWebServer[];
  onConnected: (server: RemoteWebServer) => void;
}

export const RemoteWebConnectGate = ({
  requestedRemote,
  servers,
  onConnected,
}: RemoteWebConnectGateProps) => {
  const suggestedSlug = requestedRemote?.trim() || "";
  const [name, setName] = useState(suggestedSlug || "hellomac-mini");
  const [remoteUrl, setRemoteUrl] = useState(
    suggestedSlug
      ? `https://relay.ordine.ai/nodes/${suggestedSlug}`
      : "https://relay.ordine.ai/nodes/hellomac-mini",
  );
  const [apiKey, setApiKey] = useState("");
  const [workspaceId, setWorkspaceId] = useState("default");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleNameChange = (event: ChangeEvent<HTMLInputElement>) => setName(event.target.value);
  const handleUrlChange = (event: ChangeEvent<HTMLInputElement>) =>
    setRemoteUrl(event.target.value);
  const handleKeyChange = (event: ChangeEvent<HTMLInputElement>) => setApiKey(event.target.value);
  const handleWorkspaceChange = (event: ChangeEvent<HTMLInputElement>) =>
    setWorkspaceId(event.target.value);

  const submitConnect = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (pending || !remoteUrl.trim() || !apiKey.trim()) return;
    setPending(true);
    setError(null);
    const probeResult = await ResultAsync.fromPromise(
      probeRemoteWebServer({ remoteUrl, apiKey }),
      (cause) => (cause instanceof Error ? cause.message : "连接远程节点失败"),
    );
    setPending(false);
    if (probeResult.isErr()) {
      setError(probeResult.error);

      return;
    }
    const matchedWorkspace =
      probeResult.value.workspaces.find((workspace) => workspace.id === workspaceId.trim()) ??
      probeResult.value.workspaces[0];
    const saved = remoteWebStore.addOrUpdateServer({
      name: name.trim() || remoteUrl.trim(),
      remoteUrl,
      apiKey,
      remoteWorkspaceId: matchedWorkspace?.id ?? (workspaceId.trim() || "default"),
      remoteWorkspaceName: matchedWorkspace?.name ?? "Default",
      remoteInstanceId: probeResult.value.remoteInstanceId,
    });
    setApiKey("");
    onConnected(saved);
  };

  const handleSubmit = (event: FormEvent<HTMLFormElement>) => void submitConnect(event);

  return (
    <main className="flex min-h-dvh items-center justify-center bg-background px-4 py-10 text-foreground">
      <div className="w-full max-w-lg space-y-6">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-xl border border-border bg-surface shadow-xs">
            <OrdineMark className="size-5 text-foreground" />
          </div>
          <div>
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              Ordine Web 轻客户端
            </h1>
            <p className="text-xs text-muted-foreground">
              无需本地服务端，直接连接远程 Ordine 节点查看画布、审批与执行
            </p>
          </div>
        </div>

        {servers.length > 0 && (
          <Card className="space-y-2.5 p-4" variant="surface">
            <p className="text-xs font-medium text-muted-foreground">已保存的远程节点</p>
            <div className="space-y-2">
              {servers.map((server) => {
                const handleSelect = () => {
                  remoteWebStore.selectServer(server.id);
                  onConnected(server);
                };
                const handleRemove = () => remoteWebStore.removeServer(server.id);

                return (
                  <div
                    key={server.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/80 bg-background px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{server.name}</p>
                      <p className="truncate font-mono text-[11px] text-muted-foreground">
                        {server.remoteUrl} · {server.remoteWorkspaceId}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-1.5">
                      <Button size="sm" type="button" onClick={handleSelect}>
                        连接
                      </Button>
                      <Button size="sm" type="button" variant="ghost" onClick={handleRemove}>
                        移除
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </Card>
        )}

        <Card className="space-y-4 p-5" variant="surface">
          <h2 className="text-sm font-semibold text-foreground">连接新的远程服务器</h2>
          {requestedRemote && (
            <p className="rounded-md border border-border bg-surface-2/60 px-3 py-2 text-xs text-muted-foreground">
              当前链接目标节点为{" "}
              <span className="font-mono text-foreground">{requestedRemote}</span>
              ，填写 API Key 连接后会自动打开对应画布。
            </p>
          )}
          <form className="space-y-3.5" onSubmit={handleSubmit}>
            <div className="space-y-1.5">
              <Label htmlFor="remote-web-name">节点名称</Label>
              <Input
                disabled={pending}
                id="remote-web-name"
                placeholder="例如：hellomac-mini"
                value={name}
                onChange={handleNameChange}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="remote-web-url">服务器 / Relay 地址</Label>
              <Input
                disabled={pending}
                id="remote-web-url"
                placeholder="https://relay.ordine.ai/nodes/hellomac-mini"
                value={remoteUrl}
                onChange={handleUrlChange}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="remote-web-key">API Key</Label>
              <Input
                autoComplete="off"
                disabled={pending}
                id="remote-web-key"
                placeholder="ord_..."
                type="password"
                value={apiKey}
                onChange={handleKeyChange}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="remote-web-workspace">工作区 ID</Label>
              <Input
                disabled={pending}
                id="remote-web-workspace"
                placeholder="default"
                value={workspaceId}
                onChange={handleWorkspaceChange}
              />
            </div>
            {error && (
              <p className="text-xs text-destructive" role="alert">
                {error}
              </p>
            )}
            <Button
              className="w-full"
              disabled={pending || !remoteUrl.trim() || !apiKey.trim()}
              type="submit"
            >
              {pending ? "正在验证连接…" : "连接远程节点"}
            </Button>
          </form>
        </Card>
      </div>
    </main>
  );
};
