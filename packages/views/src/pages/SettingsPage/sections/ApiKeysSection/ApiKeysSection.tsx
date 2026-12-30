import { useCallback, useEffect, useMemo, useState, type ChangeEvent, type FormEvent } from "react";
import { Check, Copy, KeyRound, Plus, ShieldAlert, ShieldCheck, Trash2, X } from "lucide-react";
import type { ApiKeySummary } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Skeleton } from "@repo/ui/skeleton";
import { cn } from "@repo/ui/lib/utils";
import { PageHeader } from "../../../../components/PageHeader";
import { useOptionalPlatform } from "../../../../platform";
import { toastStore } from "../../../../store/toastStore";
import { createApiKeysClient } from "./apiKeysClient";

const formatTimestamp = (value: string | null): string => {
  if (!value) return "尚未使用";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;

  return date.toLocaleString("zh-CN", {
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const resolveServiceOrigin = (apiBaseUrl: string | undefined): string => {
  const raw = apiBaseUrl?.trim() ?? "";
  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    return raw.replace(/\/api\/?$/u, "").replace(/\/$/u, "");
  }

  return "http://127.0.0.1:19433";
};

export const ApiKeysSection = () => {
  const platform = useOptionalPlatform();
  const client = useMemo(() => (platform ? createApiKeysClient(platform) : null), [platform]);
  const [keys, setKeys] = useState<ApiKeySummary[]>([]);
  const [loading, setLoading] = useState(Boolean(client));
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [newKeyName, setNewKeyName] = useState("");
  const [creating, setCreating] = useState(false);
  const [pendingKeyId, setPendingKeyId] = useState<string | null>(null);
  const [revealedSecret, setRevealedSecret] = useState<{ name: string; secret: string } | null>(
    null,
  );
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const serviceOrigin = resolveServiceOrigin(platform?.localApiBaseUrl ?? platform?.apiBaseUrl);
  const enabledCount = keys.filter((key) => key.enabled).length;

  const loadKeys = useCallback(async () => {
    if (!client) {
      setLoading(false);

      return;
    }
    setLoading(true);
    setErrorMessage(null);
    const result = await client.list();
    result.match(
      (data) => {
        setKeys(data.keys);
        setLoading(false);
      },
      (message) => {
        setErrorMessage(message);
        setLoading(false);
      },
    );
  }, [client]);

  useEffect(() => {
    void loadKeys();
  }, [loadKeys]);

  const handleCopy = (id: string, value: string, label: string) => {
    void (platform?.copyText(value) ?? navigator.clipboard?.writeText(value));
    setCopiedId(id);
    toastStore.getState().addToast({ type: "success", title: `已复制${label}` });
    setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1500);
  };

  const handleNameChange = (event: ChangeEvent<HTMLInputElement>) => {
    setNewKeyName(event.target.value);
  };

  const handleCreateSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!client || creating) return;
    const trimmed = newKeyName.trim();
    if (!trimmed) return;

    setCreating(true);
    setErrorMessage(null);
    const result = await client.create(trimmed);
    setCreating(false);

    result.match(
      (created) => {
        setKeys((prev) => [created.key, ...prev]);
        setNewKeyName("");
        setRevealedSecret({ name: created.key.name, secret: created.secret });
        toastStore
          .getState()
          .addToast({ type: "success", title: `已创建密钥「${created.key.name}」` });
      },
      (message) => {
        setErrorMessage(message);
      },
    );
  };

  const handleToggleKey = async (item: ApiKeySummary) => {
    if (!client || pendingKeyId) return;
    setPendingKeyId(item.id);
    const result = await client.update(item.id, { enabled: !item.enabled });
    setPendingKeyId(null);

    result.match(
      (updated) => {
        setKeys((prev) => prev.map((entry) => (entry.id === updated.id ? updated : entry)));
        toastStore.getState().addToast({
          type: "success",
          title: updated.enabled ? `已启用「${updated.name}」` : `已停用「${updated.name}」`,
        });
      },
      (message) => {
        setErrorMessage(message);
      },
    );
  };

  const handleDeleteKey = async (item: ApiKeySummary) => {
    if (!client || pendingKeyId) return;
    setPendingKeyId(item.id);
    const result = await client.remove(item.id);
    setPendingKeyId(null);

    result.match(
      () => {
        setKeys((prev) => prev.filter((entry) => entry.id !== item.id));
        toastStore.getState().addToast({ type: "success", title: `已删除密钥「${item.name}」` });
      },
      (message) => {
        setErrorMessage(message);
      },
    );
  };

  const handleDismissSecret = () => setRevealedSecret(null);

  const sampleSecret = revealedSecret?.secret ?? "<YOUR_API_KEY>";
  const sampleCurl = `curl -X POST '${serviceOrigin}/api/triggers/<pipelineId>' -H 'Authorization: Bearer ${sampleSecret}' -H 'Content-Type: application/json' -d '{"input":"hello"}'`;

  return (
    <div className="flex h-full flex-col overflow-hidden" data-testid="settings-api-keys">
      <PageHeader
        icon={<KeyRound className="size-[18px] text-muted-foreground" />}
        sub="所有外部请求（Tailscale、Webhook、远程脚本或外部 Agent）都必须携带已启用的 API 密钥才能访问 Ordine 服务。"
        title="API 密钥"
      />
      <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-8 pt-2 sm:px-7">
        <div className="space-y-5">
          <div
            className={cn(
              "flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-xs",
              enabledCount > 0
                ? "border-border bg-surface text-foreground"
                : "border-amber-500/30 bg-amber-500/[0.06] text-foreground",
            )}
            data-testid="api-keys-guard-status"
          >
            {enabledCount > 0 ? (
              <ShieldCheck className="mt-0.5 size-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
            ) : (
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400" />
            )}
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="font-medium">
                {enabledCount > 0
                  ? `外部访问保护已生效（当前 ${enabledCount} 把启用中密钥）`
                  : "当前已拦截所有外部请求（尚未创建启用中的密钥）"}
              </div>
              <p className="leading-relaxed text-muted-foreground">
                {enabledCount > 0
                  ? "外部调用必须通过 Authorization: Bearer <key> 或 X-Ordine-Api-Key 请求头校验。密钥管理接口仅限本机桌面端操作。"
                  : "在下方创建第一把 API 密钥后，外部服务即可通过该密钥触发流水线并查询任务结果。"}
              </p>
            </div>
          </div>

          <form className="flex items-center gap-2" onSubmit={handleCreateSubmit}>
            <Input
              aria-label="API 密钥名称"
              className="h-9 flex-1 text-sm"
              data-testid="api-key-name-input"
              disabled={!client || creating}
              maxLength={80}
              placeholder="输入用途名称，例如 MacBook / Tailscale / 外部 Agent"
              value={newKeyName}
              onChange={handleNameChange}
            />
            <Button
              className="h-9 shrink-0 gap-1.5"
              data-testid="api-key-create-button"
              disabled={!client || creating || newKeyName.trim().length === 0}
              size="sm"
              type="submit"
            >
              <Plus className="size-3.5" />
              <span>创建密钥</span>
            </Button>
          </form>

          {errorMessage ? (
            <div
              className="rounded-lg border border-destructive/30 bg-destructive/[0.06] px-3 py-2 text-xs text-destructive"
              role="alert"
            >
              {errorMessage}
            </div>
          ) : null}

          {revealedSecret ? (
            <div
              className="space-y-2.5 rounded-xl border border-emerald-500/35 bg-emerald-500/[0.06] p-3.5"
              data-testid="api-key-revealed-secret"
            >
              <div className="flex items-start justify-between gap-2">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-foreground">
                    新密钥已创建：{revealedSecret.name}
                  </div>
                  <p className="text-[11px] text-muted-foreground">
                    明文仅本次显示，关闭后服务端只保存哈希值，无法再次查看完整内容。
                  </p>
                </div>
                <Button
                  aria-label="关闭密钥提示"
                  className="size-6 shrink-0"
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                  onClick={handleDismissSecret}
                >
                  <X className="size-3.5" />
                </Button>
              </div>
              <div className="flex items-center gap-2">
                <code className="min-w-0 flex-1 break-all rounded-lg border border-border bg-background px-2.5 py-1.5 font-mono text-xs text-foreground">
                  {revealedSecret.secret}
                </code>
                <Button
                  className="h-8 shrink-0 gap-1.5"
                  data-testid="api-key-copy-secret"
                  size="sm"
                  type="button"
                  variant="outline"
                  onClick={() => handleCopy("secret", revealedSecret.secret, "API 密钥")}
                >
                  {copiedId === "secret" ? (
                    <Check className="size-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                  <span>复制密钥</span>
                </Button>
              </div>
            </div>
          ) : null}

          <div className="overflow-hidden rounded-xl border border-border bg-surface">
            {loading ? (
              <div className="space-y-2.5 p-3.5">
                <Skeleton className="h-10 w-full" />
                <Skeleton className="h-10 w-full" />
              </div>
            ) : keys.length === 0 ? (
              <div
                className="flex flex-col items-center justify-center px-4 py-8 text-center"
                data-testid="api-keys-empty"
              >
                <KeyRound className="size-5 text-muted-foreground/60" />
                <p className="mt-2 text-xs font-medium text-foreground">暂无外部访问密钥</p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  输入名称并点击「创建密钥」生成第一把访问凭据。
                </p>
              </div>
            ) : (
              <div className="divide-y divide-border/70">
                {keys.map((item) => {
                  const isBusy = pendingKeyId === item.id;
                  const handleToggleClick = () => {
                    void handleToggleKey(item);
                  };
                  const handleDeleteClick = () => {
                    void handleDeleteKey(item);
                  };

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-3"
                      data-testid={`api-key-row-${item.id}`}
                    >
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="truncate text-sm font-medium text-foreground">
                            {item.name}
                          </span>
                          <span
                            className={cn(
                              "inline-flex shrink-0 items-center rounded-md px-1.5 py-0.5 text-[10.5px] font-medium",
                              item.enabled
                                ? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {item.enabled ? "启用中" : "已停用"}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 text-[11px] text-muted-foreground">
                          <code className="font-mono text-foreground/80">
                            {item.prefix}…{item.lastFour}
                          </code>
                          <span>创建于 {formatTimestamp(item.createdAt)}</span>
                          <span>最近使用：{formatTimestamp(item.lastUsedAt)}</span>
                        </div>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Button
                          className="h-7 px-2.5 text-xs"
                          data-testid={`api-key-toggle-${item.id}`}
                          disabled={isBusy}
                          size="sm"
                          type="button"
                          variant="outline"
                          onClick={handleToggleClick}
                        >
                          {item.enabled ? "停用" : "启用"}
                        </Button>
                        <Button
                          aria-label={`删除密钥 ${item.name}`}
                          className="size-7 text-muted-foreground hover:text-destructive"
                          data-testid={`api-key-delete-${item.id}`}
                          disabled={isBusy}
                          size="icon-sm"
                          type="button"
                          variant="ghost"
                          onClick={handleDeleteClick}
                        >
                          <Trash2 className="size-3.5" />
                        </Button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <div className="space-y-2.5 rounded-xl border border-border bg-surface-2/40 p-3.5">
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-medium text-foreground">外部调用方式</div>
              <Button
                className="h-6 gap-1 px-2 text-[11px]"
                size="sm"
                type="button"
                variant="ghost"
                onClick={() => handleCopy("curl", sampleCurl, "调用示例")}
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
                <span className="text-foreground">POST</span> {serviceOrigin}
                /api/triggers/&lt;pipelineId&gt;（加{" "}
                <span className="text-foreground">?wait=true</span> 可同步等结果）
              </div>
              <div>
                <span className="text-foreground">GET</span> {serviceOrigin}
                /api/triggers/jobs/&lt;jobId&gt;（查询任务状态）
              </div>
              <div>
                <span className="text-foreground">GET</span> {serviceOrigin}
                /api/triggers/jobs/&lt;jobId&gt;/result（获取运行结果与产物）
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
