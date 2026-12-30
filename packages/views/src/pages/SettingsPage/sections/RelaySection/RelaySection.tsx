import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import {
  Activity,
  Check,
  Copy,
  Link2,
  Loader2,
  PlugZap,
  Radio,
  RefreshCw,
  ShieldAlert,
  ShieldCheck,
  Unplug,
} from "lucide-react";
import {
  DEFAULT_RELAY_SERVER_URL,
  type ProbeRelayResponse,
  type RelayConnectionState,
  type RelayStatusResponse,
  type UpdateRelayConfigInput,
} from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Skeleton } from "@repo/ui/skeleton";
import { cn } from "@repo/ui/lib/utils";
import { PageHeader } from "../../../../components/PageHeader";
import { useOptionalPlatform } from "../../../../platform";
import { toastStore } from "../../../../store/toastStore";
import { createRelayClient } from "./relayClient";

const STATUS_POLL_INTERVAL_MS = 5000;

const formatTimestamp = (value: string | null): string => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
};

const STATE_META: Record<
  RelayConnectionState,
  { label: string; description: string; badgeClass: string }
> = {
  connected: {
    label: "已接入中继 · 在线",
    description: "当前 Ordine 节点已与中继服务建立持久隧道，外部请求可通过节点公网地址安全转发。",
    badgeClass: "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400",
  },
  connecting: {
    label: "正在连接中继…",
    description: "正在向中继服务发起隧道握手并校验节点密钥。",
    badgeClass: "bg-amber-500/12 text-amber-700 dark:text-amber-400",
  },
  reconnecting: {
    label: "隧道重连中…",
    description: "隧道连接曾中断，系统正在自动按退避策略重连。",
    badgeClass: "bg-amber-500/12 text-amber-700 dark:text-amber-400",
  },
  error: {
    label: "接入配置异常",
    description: "未能建立中继隧道，请检查 Relay 地址、节点 ID 与节点密钥。",
    badgeClass: "bg-destructive/12 text-destructive",
  },
  disabled: {
    label: "未启用中继接入",
    description: "填写 Relay 地址、节点 ID 和节点密钥后启用，即可从公网安全访问当前节点。",
    badgeClass: "bg-muted text-muted-foreground",
  },
};

export const RelaySection = () => {
  const platform = useOptionalPlatform();
  const client = useMemo(() => (platform ? createRelayClient(platform) : null), [platform]);

  const [snapshot, setSnapshot] = useState<RelayStatusResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(client));
  const [saving, setSaving] = useState(false);
  const [probing, setProbing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [probeResult, setProbeResult] = useState<ProbeRelayResponse | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [relayUrl, setRelayUrl] = useState(DEFAULT_RELAY_SERVER_URL);
  const [nodeId, setNodeId] = useState("");
  const [nodeSecret, setNodeSecret] = useState("");

  const syncFormFromSnapshot = useCallback((data: RelayStatusResponse) => {
    setSnapshot(data);
    setRelayUrl(data.config.relayUrl || DEFAULT_RELAY_SERVER_URL);
    setNodeId(data.config.nodeId);
  }, []);

  const refreshStatus = useCallback(
    async (updateForm: boolean) => {
      if (!client) {
        setLoading(false);

        return;
      }
      const result = await client.getStatus();
      result.match(
        (data) => {
          if (updateForm) {
            syncFormFromSnapshot(data);
          } else {
            setSnapshot(data);
          }
          setLoading(false);
        },
        (message) => {
          setErrorMessage(message);
          setLoading(false);
        },
      );
    },
    [client, syncFormFromSnapshot],
  );

  useEffect(() => {
    void refreshStatus(true);
  }, [refreshStatus]);

  const currentState = snapshot?.status.state ?? "disabled";

  useEffect(() => {
    if (!client || currentState === "disabled") return;
    const timer = setInterval(() => {
      void refreshStatus(false);
    }, STATUS_POLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [client, currentState, refreshStatus]);

  const handleCopy = (id: string, value: string, label: string) => {
    void (platform?.copyText(value) ?? navigator.clipboard?.writeText(value));
    setCopiedId(id);
    toastStore.getState().addToast({ type: "success", title: `已复制${label}` });
    setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1500);
  };

  const handleRelayUrlChange = (event: ChangeEvent<HTMLInputElement>) => {
    setRelayUrl(event.target.value);
    setProbeResult(null);
  };

  const handleNodeIdChange = (event: ChangeEvent<HTMLInputElement>) => {
    setNodeId(event.target.value);
    setProbeResult(null);
  };

  const handleNodeSecretChange = (event: ChangeEvent<HTMLInputElement>) => {
    setNodeSecret(event.target.value);
  };

  const submitConfig = async (enabledOverride?: boolean) => {
    if (!client || saving) return;
    const trimmedUrl = relayUrl.trim();
    const trimmedNodeId = nodeId.trim();
    const trimmedSecret = nodeSecret.trim();

    if (!trimmedUrl) {
      setErrorMessage("请填写 Relay 服务地址。");

      return;
    }
    if (!trimmedNodeId) {
      setErrorMessage("请填写节点 ID（例如 hellomac-mini）。");

      return;
    }

    const willEnable = enabledOverride ?? snapshot?.config.enabled ?? false;
    if (willEnable && !trimmedSecret && !snapshot?.config.hasSecret) {
      setErrorMessage("首次启用中继接入时，请填写节点密钥。");

      return;
    }

    const payload: UpdateRelayConfigInput = {
      enabled: willEnable,
      relayUrl: trimmedUrl,
      nodeId: trimmedNodeId,
      ...(trimmedSecret ? { nodeSecret: trimmedSecret } : {}),
    };

    setSaving(true);
    setErrorMessage(null);
    const result = await client.updateConfig(payload);
    setSaving(false);

    result.match(
      (data) => {
        syncFormFromSnapshot(data);
        setNodeSecret("");
        toastStore.getState().addToast({
          type: "success",
          title: willEnable ? "已保存配置并启动中继接入" : "已保存中继配置",
        });
      },
      (message) => {
        setErrorMessage(message);
      },
    );
  };

  const handleFormSubmit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void submitConfig();
  };

  const handleConnectClick = () => {
    void submitConfig(true);
  };

  const handleDisconnectClick = () => {
    void handleDisconnect();
  };

  const handleReconnectClick = () => {
    void handleReconnect();
  };

  const handleProbeClick = () => {
    void handleProbe();
  };

  const handleDisconnect = async () => {
    if (!client || saving) return;
    setSaving(true);
    setErrorMessage(null);
    const result = await client.disconnect();
    setSaving(false);
    result.match(
      (data) => {
        syncFormFromSnapshot(data);
        toastStore.getState().addToast({ type: "success", title: "已断开中继连接" });
      },
      (message) => {
        setErrorMessage(message);
      },
    );
  };

  const handleReconnect = async () => {
    if (!client || saving) return;
    setSaving(true);
    setErrorMessage(null);
    const result = await client.connect();
    setSaving(false);
    result.match(
      (data) => {
        syncFormFromSnapshot(data);
        toastStore.getState().addToast({ type: "success", title: "已触发中继重连" });
      },
      (message) => {
        setErrorMessage(message);
      },
    );
  };

  const handleProbe = async () => {
    if (!client || probing) return;
    const trimmedUrl = relayUrl.trim();
    if (!trimmedUrl) {
      setErrorMessage("请先填写 Relay 服务地址。");

      return;
    }
    setProbing(true);
    setErrorMessage(null);
    const trimmedNodeId = nodeId.trim();
    const result = await client.probe({
      relayUrl: trimmedUrl,
      ...(trimmedNodeId ? { nodeId: trimmedNodeId } : {}),
    });
    setProbing(false);
    result.match(
      (data) => {
        setProbeResult(data);
        toastStore.getState().addToast({
          type: "success",
          title: `中继可达（在线节点 ${data.onlineNodes.length} 个）`,
        });
      },
      (message) => {
        setProbeResult(null);
        setErrorMessage(message);
      },
    );
  };

  const stateMeta = STATE_META[currentState];
  const publicNodeUrl =
    snapshot?.status.publicNodeUrl ??
    (relayUrl.trim() && nodeId.trim()
      ? `${relayUrl.trim().replace(/\/+$/u, "")}/nodes/${encodeURIComponent(nodeId.trim())}`
      : null);
  const sampleHealthCurl = publicNodeUrl ? `curl -sS '${publicNodeUrl}/health'` : "";

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="settings-relay">
      <PageHeader
        icon={<Radio className="size-[18px] text-muted-foreground" />}
        sub="将当前 Ordine 节点安全接入中继服务，为外部系统（Gutenberg、Webhook、远程工作区）提供稳定的 HTTPS 访问入口。"
        title="中继服务"
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-7">
        {loading ? (
          <div className="space-y-3">
            <Skeleton className="h-20 w-full rounded-xl" />
            <Skeleton className="h-44 w-full rounded-xl" />
          </div>
        ) : (
          <div className="space-y-5">
            <div
              className={cn(
                "flex flex-col gap-3 rounded-xl border px-3.5 py-3 text-xs sm:flex-row sm:items-start sm:justify-between",
                currentState === "connected"
                  ? "border-emerald-500/30 bg-emerald-500/[0.05] text-foreground"
                  : currentState === "error"
                    ? "border-destructive/30 bg-destructive/[0.05] text-foreground"
                    : "border-border bg-surface text-foreground",
              )}
              data-testid="relay-status-banner"
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                {currentState === "connected" ? (
                  <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : currentState === "connecting" || currentState === "reconnecting" ? (
                  <Loader2 className="mt-0.5 size-4 shrink-0 animate-spin text-amber-600 dark:text-amber-400" />
                ) : currentState === "error" ? (
                  <ShieldAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
                ) : (
                  <Radio className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
                )}
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium">{stateMeta.label}</span>
                    <span
                      className={cn(
                        "inline-flex items-center rounded-md px-1.5 py-0.5 text-[10.5px] font-medium",
                        stateMeta.badgeClass,
                      )}
                    >
                      {currentState}
                    </span>
                  </div>
                  <p className="leading-relaxed text-muted-foreground">
                    {snapshot?.status.lastError ?? stateMeta.description}
                  </p>
                  {snapshot && snapshot.config.enabled ? (
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 pt-0.5 text-[11px] text-muted-foreground tabular-nums">
                      <span>连接时间：{formatTimestamp(snapshot.status.connectedAt)}</span>
                      <span>最近心跳：{formatTimestamp(snapshot.status.lastHeartbeatAt)}</span>
                      <span>
                        转发请求：{snapshot.status.totalForwardedRequests}（进行中{" "}
                        {snapshot.status.activeRequests}）
                      </span>
                      {snapshot.status.reconnectAttempts > 0 ? (
                        <span>重连次数：{snapshot.status.reconnectAttempts}</span>
                      ) : null}
                    </div>
                  ) : null}
                </div>
              </div>

              <div className="flex shrink-0 items-center gap-1.5">
                {snapshot?.config.enabled ? (
                  <>
                    <Button
                      className="h-7 gap-1 px-2.5 text-xs"
                      data-testid="relay-reconnect-button"
                      disabled={!client || saving}
                      size="sm"
                      type="button"
                      variant="outline"
                      onClick={handleReconnectClick}
                    >
                      <RefreshCw className="size-3" />
                      <span>重连</span>
                    </Button>
                    <Button
                      className="h-7 gap-1 px-2.5 text-xs"
                      data-testid="relay-disconnect-button"
                      disabled={!client || saving}
                      size="sm"
                      type="button"
                      variant="outline"
                      onClick={handleDisconnectClick}
                    >
                      <Unplug className="size-3" />
                      <span>断开</span>
                    </Button>
                  </>
                ) : null}
              </div>
            </div>

            {publicNodeUrl ? (
              <div
                className="space-y-2 rounded-xl border border-border bg-surface p-3.5"
                data-testid="relay-public-url-card"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-medium text-foreground">
                    <Link2 className="size-3.5 text-muted-foreground" />
                    <span>节点公网入口地址</span>
                  </div>
                  <Button
                    className="h-6 gap-1 px-2 text-[11px]"
                    data-testid="relay-copy-public-url"
                    size="sm"
                    type="button"
                    variant="ghost"
                    onClick={() => handleCopy("publicUrl", publicNodeUrl, "节点入口地址")}
                  >
                    {copiedId === "publicUrl" ? (
                      <Check className="size-3 text-emerald-600" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <span>复制地址</span>
                  </Button>
                </div>
                <code className="block break-all rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground">
                  {publicNodeUrl}
                </code>
                <p className="text-[11px] text-muted-foreground">
                  外部服务（如 Gutenberg `GUTENBERG_ORDINE_URL`）或其他设备上的 Ordine
                  远程工作区可直接使用该地址，并配合 API 密钥或 Pipeline Grant 凭证访问。
                </p>
              </div>
            ) : null}

            <form
              className="space-y-4 rounded-xl border border-border bg-surface p-4"
              onSubmit={handleFormSubmit}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground" htmlFor="relay-server-url">
                    Relay 服务地址
                  </label>
                  <Input
                    className="h-9 text-sm"
                    data-testid="relay-url-input"
                    disabled={!client || saving}
                    id="relay-server-url"
                    placeholder={DEFAULT_RELAY_SERVER_URL}
                    value={relayUrl}
                    onChange={handleRelayUrlChange}
                  />
                </div>
                <div className="space-y-1.5">
                  <label className="text-xs font-medium text-foreground" htmlFor="relay-node-id">
                    节点 ID
                  </label>
                  <Input
                    className="h-9 font-mono text-sm"
                    data-testid="relay-node-id-input"
                    disabled={!client || saving}
                    id="relay-node-id"
                    maxLength={64}
                    placeholder="例如 hellomac-mini"
                    value={nodeId}
                    onChange={handleNodeIdChange}
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <label
                    className="text-xs font-medium text-foreground"
                    htmlFor="relay-node-secret"
                  >
                    节点密钥（Node Secret）
                  </label>
                  {snapshot?.config.hasSecret ? (
                    <span className="font-mono text-[11px] text-muted-foreground">
                      当前已保存：{snapshot.config.secretPrefix}…{snapshot.config.secretLastFour}
                    </span>
                  ) : null}
                </div>
                <Input
                  autoComplete="off"
                  className="h-9 font-mono text-sm"
                  data-testid="relay-secret-input"
                  disabled={!client || saving}
                  id="relay-node-secret"
                  placeholder={
                    snapshot?.config.hasSecret
                      ? "已保存密钥（留空保持不变，输入新密钥即可轮换）"
                      : "输入 Relay 服务端为该节点分配的密钥"
                  }
                  type="password"
                  value={nodeSecret}
                  onChange={handleNodeSecretChange}
                />
                <p className="text-[11px] text-muted-foreground">
                  密钥仅保存在本机隔离配置中（权限 0600），中继管理接口仅限本机桌面端访问，不会通过
                  Relay 向外部暴露。
                </p>
              </div>

              {errorMessage ? (
                <div
                  className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive"
                  role="alert"
                >
                  {errorMessage}
                </div>
              ) : null}

              {probeResult ? (
                <div
                  className="flex items-start gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/[0.06] px-3 py-2 text-xs text-foreground"
                  data-testid="relay-probe-result"
                >
                  <Activity className="mt-0.5 size-3.5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                  <div className="space-y-0.5">
                    <div className="font-medium">
                      中继服务可达：{probeResult.relayUrl}
                      {nodeId.trim()
                        ? probeResult.nodeOnline
                          ? `（节点「${nodeId.trim()}」当前在线）`
                          : `（节点「${nodeId.trim()}」暂未在线）`
                        : ""}
                    </div>
                    <div className="text-[11px] text-muted-foreground">
                      在线节点：
                      {probeResult.onlineNodes.length > 0
                        ? probeResult.onlineNodes.join("、")
                        : "暂无在线节点"}
                    </div>
                  </div>
                </div>
              ) : null}

              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <Button
                  className="h-8 gap-1.5 text-xs"
                  data-testid="relay-probe-button"
                  disabled={!client || probing || !relayUrl.trim()}
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={handleProbeClick}
                >
                  {probing ? (
                    <Loader2 className="size-3.5 animate-spin" />
                  ) : (
                    <Activity className="size-3.5" />
                  )}
                  <span>探测中继</span>
                </Button>

                <div className="flex items-center gap-2">
                  <Button
                    className="h-8 text-xs"
                    data-testid="relay-save-button"
                    disabled={!client || saving}
                    size="sm"
                    type="submit"
                    variant="outline"
                  >
                    仅保存配置
                  </Button>
                  <Button
                    className="h-8 gap-1.5 text-xs"
                    data-testid="relay-connect-button"
                    disabled={!client || saving}
                    size="sm"
                    type="button"
                    onClick={handleConnectClick}
                  >
                    <PlugZap className="size-3.5" />
                    <span>{snapshot?.config.enabled ? "保存并重连" : "保存并接入"}</span>
                  </Button>
                </div>
              </div>
            </form>

            {publicNodeUrl ? (
              <div className="space-y-2.5 rounded-xl border border-border bg-surface-2/40 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="text-xs font-medium text-foreground">快速连通性验证</div>
                  <Button
                    className="h-6 gap-1 px-2 text-[11px]"
                    size="sm"
                    type="button"
                    variant="ghost"
                    onClick={() => handleCopy("curl", sampleHealthCurl, "检测命令")}
                  >
                    {copiedId === "curl" ? (
                      <Check className="size-3 text-emerald-600" />
                    ) : (
                      <Copy className="size-3" />
                    )}
                    <span>复制 cURL</span>
                  </Button>
                </div>
                <div className="space-y-1 font-mono text-[11px] text-muted-foreground">
                  <div>
                    <span className="text-foreground">GET</span> {publicNodeUrl}/health（健康检查）
                  </div>
                  <div>
                    <span className="text-foreground">GET</span> {publicNodeUrl}
                    /api/execution/readiness（就绪与能力检查，需携带 API 密钥）
                  </div>
                  <div>
                    <span className="text-foreground">POST</span> {publicNodeUrl}
                    /api/triggers/&lt;pipelineId&gt;（触发流水线）
                  </div>
                </div>
              </div>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
};
