import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ComponentType,
  type ReactNode,
  type SVGProps,
} from "react";
import { Link } from "@tanstack/react-router";
import { ArrowUpRight, Check, Cpu, Gauge, Globe, Monitor, Pin, RefreshCw } from "lucide-react";
import { Result, ResultAsync } from "neverthrow";
import { useStore } from "zustand";
import {
  ModelQuotasResponseSchema,
  type ModelQuotasResponse,
  type ProviderQuota,
  type QuotaWindow,
} from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { browserStorage } from "@repo/ui/lib/browserStorage";
import { Popover, PopoverContent, PopoverTrigger } from "@repo/ui/popover";
import { cn } from "@repo/ui/lib/utils";
import {
  ClaudeIcon,
  CodexIcon,
  CopilotIcon,
  DeepSeekIcon,
  GoogleIcon,
  HermesAgentIcon,
  KimiIcon,
  KiroIcon,
  MistralIcon,
  OpenClawIcon,
  OpenCodeIcon,
  PiAgentIcon,
  TraeIcon,
  ZCodeIcon,
} from "../icons";
import { executionActivityStore } from "../../execution/executionActivity";
import { useOptionalPlatform } from "../../platform";

const POLL_INTERVAL_MS = 60_000;
const DEFAULT_VISIBLE_COUNT = 3;
const PINNED_STORAGE_KEY_PREFIX = "ordine.statusbar.pinnedRuntimes";
const EMPTY_PROVIDERS: ProviderQuota[] = [];

const getPinnedStorageKey = (remoteWorkspaceId?: string | null): string =>
  remoteWorkspaceId
    ? `${PINNED_STORAGE_KEY_PREFIX}:remote:${remoteWorkspaceId}`
    : `${PINNED_STORAGE_KEY_PREFIX}:local`;

type BrandIcon = ComponentType<SVGProps<SVGSVGElement>>;

const PROVIDER_ICON_MAP: Record<string, { icon: BrandIcon; colorClass?: string }> = {
  codex: { icon: CodexIcon, colorClass: "text-foreground" },
  kimi: { icon: KimiIcon, colorClass: "text-foreground" },
  "kimi-code": { icon: KimiIcon, colorClass: "text-foreground" },
  zcode: { icon: ZCodeIcon, colorClass: "text-foreground" },
  copilot: { icon: CopilotIcon, colorClass: "text-foreground" },
  "github-copilot": { icon: CopilotIcon, colorClass: "text-foreground" },
  claude: { icon: ClaudeIcon },
  "claude-code": { icon: ClaudeIcon },
  deepseek: { icon: DeepSeekIcon },
  "deepseek-harness": { icon: DeepSeekIcon },
  gemini: { icon: GoogleIcon },
  google: { icon: GoogleIcon },
  opencode: { icon: OpenCodeIcon, colorClass: "text-foreground" },
  mistral: { icon: MistralIcon },
  "mistral-vibe": { icon: MistralIcon },
  kiro: { icon: KiroIcon },
  trae: { icon: TraeIcon },
  openclaw: { icon: OpenClawIcon },
  hermes: { icon: HermesAgentIcon, colorClass: "text-foreground" },
  pi: { icon: PiAgentIcon, colorClass: "text-foreground" },
  "pi-agent": { icon: PiAgentIcon, colorClass: "text-foreground" },
  bifrost: { icon: PiAgentIcon, colorClass: "text-foreground" },
  commonstack: { icon: PiAgentIcon, colorClass: "text-foreground" },
};

const renderProviderBrandIcon = (provider: ProviderQuota, className = "size-3.5 shrink-0") => {
  const entry =
    PROVIDER_ICON_MAP[provider.provider] ??
    PROVIDER_ICON_MAP[provider.id] ??
    (provider.id.startsWith("pi-") ? PROVIDER_ICON_MAP["pi"] : undefined);
  if (!entry) {
    return <Cpu aria-hidden="true" className={cn("opacity-75", className)} />;
  }
  const Icon = entry.icon;

  return <Icon aria-hidden="true" className={cn(entry.colorClass, className)} />;
};

const loadPinnedIds = (storageKey: string): string[] | null => {
  const raw = browserStorage.getItem(storageKey);
  if (!raw) return null;
  const parsed = Result.fromThrowable(
    () => JSON.parse(raw) as unknown,
    () => null,
  )();
  if (parsed.isErr() || !Array.isArray(parsed.value)) return null;
  const ids = parsed.value.filter(
    (item): item is string => typeof item === "string" && item.length > 0,
  );

  return ids;
};

const savePinnedIds = (storageKey: string, ids: string[] | null) => {
  if (ids === null) {
    browserStorage.removeItem(storageKey);

    return;
  }
  browserStorage.setItem(storageKey, JSON.stringify(ids));
};

const formatTokens = (value: number): string => {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(2)}M`;
  if (value >= 1000) return `${(value / 1000).toFixed(value >= 10_000 ? 0 : 1)}k`;

  return String(Math.round(value));
};

const formatBalance = (balance: number, currency: string): string => {
  const formatted = balance.toLocaleString("en-US", {
    minimumFractionDigits: balance < 100 ? 2 : 0,
    maximumFractionDigits: 2,
  });
  if (currency === "CNY") return `¥${formatted}`;
  if (currency === "USD") return `$${formatted}`;

  return `${formatted} ${currency}`;
};

const formatResetCountdown = (seconds: number | null): string | null => {
  if (seconds === null || !Number.isFinite(seconds)) return null;
  if (seconds <= 60) return "即将重置";
  const totalMinutes = Math.floor(seconds / 60);
  const days = Math.floor(totalMinutes / (60 * 24));
  const hours = Math.floor((totalMinutes % (60 * 24)) / 60);
  const minutes = totalMinutes % 60;
  if (days > 0) return `${days}天${hours > 0 ? ` ${hours}小时` : ""}后重置`;
  if (hours > 0) return `${hours}小时${minutes > 0 ? ` ${minutes}分` : ""}后重置`;

  return `${minutes}分钟后重置`;
};

const meterFillClass = (usedPercent: number): string => {
  if (usedPercent >= 95) return "bg-destructive";
  if (usedPercent >= 80) return "bg-amber-500";

  return "bg-emerald-500";
};

const isWindowDepleted = (window: QuotaWindow | null | undefined): boolean =>
  Boolean(window && (window.usedPercent >= 100 || Math.round(window.remainingPercent) <= 0));

const statusBadgeMeta = (provider: ProviderQuota) => {
  if (provider.status === "exhausted") {
    const depleted =
      isWindowDepleted(provider.primaryWindow) || isWindowDepleted(provider.secondaryWindow);

    return {
      label: depleted ? "已用尽" : "即将用尽",
      className: "border-destructive/30 bg-destructive/10 text-destructive",
    };
  }
  if (provider.status === "warning") {
    return {
      label: "偏高",
      className: "border-amber-500/30 bg-amber-500/10 text-amber-700 dark:text-amber-300",
    };
  }
  if (provider.status === "ok") {
    return {
      label: "正常",
      className: "border-emerald-500/25 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300",
    };
  }
  if (provider.status === "error") {
    return {
      label: "不可用",
      className: "border-destructive/25 bg-destructive/10 text-destructive",
    };
  }

  return {
    label: "已配置",
    className: "border-border bg-surface-2 text-muted-foreground",
  };
};

const renderWindowRow = (window: QuotaWindow) => {
  const countdown = formatResetCountdown(window.resetAfterSeconds);

  return (
    <div key={window.id} className="space-y-1">
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <span className="text-muted-foreground">{window.label}</span>
        <div className="flex items-center gap-2 font-mono tabular-nums">
          <span
            className={cn(
              "font-medium",
              window.usedPercent >= 95
                ? "text-destructive"
                : window.usedPercent >= 80
                  ? "text-amber-600 dark:text-amber-400"
                  : "text-foreground",
            )}
          >
            剩余 {Math.round(window.remainingPercent)}%
          </span>
          {countdown ? (
            <span className="text-[10px] text-muted-foreground">{countdown}</span>
          ) : null}
        </div>
      </div>
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-surface-2">
        <div
          className={cn("h-full rounded-full transition-all", meterFillClass(window.usedPercent))}
          style={{ width: `${Math.max(2, Math.min(100, window.usedPercent))}%` }}
        />
      </div>
    </div>
  );
};

export interface AppStatusBarProps {
  executionSlot?: ReactNode;
  notificationSlot?: ReactNode;
}

export const AppStatusBar = ({ executionSlot, notificationSlot }: AppStatusBarProps = {}) => {
  const platform = useOptionalPlatform();
  const remoteWorkspace = platform?.activeRemoteWorkspace ?? null;
  const pinnedStorageKey = getPinnedStorageKey(remoteWorkspace?.id);
  const activeJobCount = useStore(executionActivityStore, (state) => state.activeJobCount);
  const refreshVersion = useStore(executionActivityStore, (state) => state.refreshVersion);
  const [quotas, setQuotas] = useState<ModelQuotasResponse | null>(null);
  const [loading, setLoading] = useState(false);
  const [pinnedIds, setPinnedIds] = useState<string[] | null>(() =>
    loadPinnedIds(pinnedStorageKey),
  );

  useEffect(() => {
    setPinnedIds(loadPinnedIds(pinnedStorageKey));
  }, [pinnedStorageKey]);

  const fetchEndpointQuotas = useCallback(
    async (baseUrl: string, forceRefresh: boolean): Promise<ModelQuotasResponse | null> => {
      if (!platform) return null;
      const base = baseUrl.replace(/\/+$/u, "");
      const url = `${base}/usage/quotas${forceRefresh ? "?refresh=1" : ""}`;
      const result = await ResultAsync.fromPromise(
        platform.request(url).then(async (response) => {
          if (!response.ok) return null;
          const json: unknown = await response.json();
          const parsed = ModelQuotasResponseSchema.safeParse(json);

          return parsed.success ? parsed.data : null;
        }),
        () => null,
      );

      return result.isOk() ? result.value : null;
    },
    [platform],
  );

  const fetchQuotas = useCallback(
    async (forceRefresh = false) => {
      if (!platform) return;
      setLoading(true);
      const activeResult = await fetchEndpointQuotas(platform.apiBaseUrl, forceRefresh);
      setLoading(false);
      if (activeResult) setQuotas(activeResult);
    },
    [fetchEndpointQuotas, platform],
  );

  useEffect(() => {
    if (!platform) return;
    setQuotas(null);
    void fetchQuotas(false);
    const timer = setInterval(() => {
      void fetchQuotas(false);
    }, POLL_INTERVAL_MS);

    return () => clearInterval(timer);
  }, [fetchQuotas, platform]);

  useEffect(() => {
    if (refreshVersion === 0 || !platform) return;
    void fetchQuotas(true);
  }, [fetchQuotas, platform, refreshVersion]);

  const handleRefreshClick = () => {
    void fetchQuotas(true);
  };

  const activeProviders = quotas?.providers ?? EMPTY_PROVIDERS;

  const allProviders = useMemo(
    () => [
      ...activeProviders.filter((item) => item.status !== "error"),
      ...activeProviders.filter((item) => item.status === "error"),
    ],
    [activeProviders],
  );

  const defaultVisibleIds = useMemo(
    () => allProviders.slice(0, DEFAULT_VISIBLE_COUNT).map((item) => item.id),
    [allProviders],
  );

  const effectivePinnedIds = useMemo(() => {
    if (pinnedIds === null) return null;
    const valid = pinnedIds.filter((id) => allProviders.some((item) => item.id === id));

    return valid.length > 0 ? valid : null;
  }, [allProviders, pinnedIds]);

  const activePinnedSet = useMemo(
    () => new Set(effectivePinnedIds ?? defaultVisibleIds),
    [defaultVisibleIds, effectivePinnedIds],
  );

  const visibleProviders = useMemo(() => {
    if (effectivePinnedIds === null) return allProviders.slice(0, DEFAULT_VISIBLE_COUNT);

    return allProviders.filter((item) => activePinnedSet.has(item.id));
  }, [activePinnedSet, allProviders, effectivePinnedIds]);

  const hiddenCount = Math.max(0, allProviders.length - visibleProviders.length);

  const handleTogglePin = (providerId: string) => {
    setPinnedIds((current) => {
      const base = current ?? defaultVisibleIds;
      const exists = base.includes(providerId);
      const next = exists ? base.filter((id) => id !== providerId) : [...base, providerId];
      savePinnedIds(pinnedStorageKey, next);

      return next;
    });
  };

  const handleResetPins = () => {
    savePinnedIds(pinnedStorageKey, null);
    setPinnedIds(null);
  };

  const renderProviderCard = (provider: ProviderQuota, keyPrefix: string) => {
    const badge = statusBadgeMeta(provider);
    const isPinned = activePinnedSet.has(provider.id);
    const handlePinClick = () => handleTogglePin(provider.id);

    return (
      <div key={`${keyPrefix}-${provider.id}`} className="space-y-2 px-3.5 py-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="flex min-w-0 items-center gap-1.5">
            {renderProviderBrandIcon(provider, "size-3.5 shrink-0")}
            <span className="truncate text-xs font-semibold text-foreground">{provider.name}</span>
            {provider.plan ? (
              <span className="rounded bg-surface-2 px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">
                {provider.plan}
              </span>
            ) : null}
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <span
              className={cn(
                "rounded border px-1.5 py-0.5 text-[10px] font-medium",
                badge.className,
              )}
            >
              {badge.label}
            </span>
            <Button
              aria-label={
                isPinned ? `在状态栏隐藏 ${provider.name}` : `在状态栏显示 ${provider.name}`
              }
              aria-pressed={isPinned}
              className={cn(
                "size-6 rounded-md transition-colors",
                isPinned
                  ? "bg-foreground/[0.08] text-foreground hover:bg-foreground/[0.12]"
                  : "text-muted-foreground/60 hover:bg-foreground/[0.06] hover:text-foreground",
              )}
              data-testid={`status-bar-pin-${provider.id}`}
              size="icon-sm"
              title={isPinned ? "已在状态栏显示（点击隐藏）" : "点击固定到状态栏"}
              type="button"
              variant="ghost"
              onClick={handlePinClick}
            >
              {isPinned ? <Check className="size-3" /> : <Pin className="size-3" />}
            </Button>
          </div>
        </div>

        {provider.primaryWindow ? renderWindowRow(provider.primaryWindow) : null}
        {provider.secondaryWindow ? renderWindowRow(provider.secondaryWindow) : null}

        {provider.credits ? (
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">账户额度</span>
            <span className="font-mono font-medium tabular-nums text-foreground">
              {provider.credits.unlimited
                ? "无限制"
                : provider.credits.balance === null
                  ? "—"
                  : formatBalance(provider.credits.balance, provider.credits.currency)}
            </span>
          </div>
        ) : null}

        {provider.defaultModel ? (
          <div className="flex items-center justify-between text-[11px]">
            <span className="text-muted-foreground">默认模型</span>
            <span className="truncate font-mono text-[10.5px] text-foreground">
              {provider.defaultModel}
            </span>
          </div>
        ) : null}

        {provider.status === "error" && provider.errorMessage ? (
          <p className="text-[11px] text-destructive/85">{provider.errorMessage}</p>
        ) : null}
      </div>
    );
  };

  return (
    <footer
      aria-label="状态栏"
      className="relative z-20 flex h-[var(--app-status-bar-height,1.75rem)] w-full shrink-0 items-center justify-between gap-3 border-t border-border/70 bg-sidebar px-3 text-[11px] text-muted-foreground select-none"
      data-slot="app-status-bar"
      data-testid="app-status-bar"
    >
      {/* Left cluster: Notifications + Host/Workspace connection + Running jobs */}
      <div className="flex min-w-0 items-center gap-2">
        {notificationSlot ? (
          <>
            {notificationSlot}
            <span aria-hidden="true" className="h-3 w-px bg-border/80" />
          </>
        ) : null}

        <Link
          className="inline-flex min-w-0 items-center gap-1.5 rounded px-1.5 py-0.5 transition-colors hover:bg-foreground/[0.06] hover:text-foreground"
          data-testid="status-bar-workspace"
          to="/settings"
        >
          <span aria-hidden="true" className="size-1.5 shrink-0 rounded-full bg-emerald-500" />
          {remoteWorkspace ? (
            <>
              <Globe className="size-3 shrink-0 text-cobalt" />
              <span className="truncate font-medium text-foreground/85">
                远程 · {remoteWorkspace.name}
              </span>
            </>
          ) : (
            <>
              <Monitor className="size-3 shrink-0" />
              <span className="truncate font-medium text-foreground/85">本地工作台</span>
            </>
          )}
        </Link>

        {executionSlot ? (
          <>
            <span aria-hidden="true" className="h-3 w-px bg-border/80" />
            {executionSlot}
          </>
        ) : activeJobCount > 0 ? (
          <>
            <span aria-hidden="true" className="h-3 w-px bg-border/80" />
            <Link
              className="inline-flex shrink-0 items-center gap-1.5 rounded px-1.5 py-0.5 font-medium text-cobalt transition-colors hover:bg-cobalt/10"
              data-testid="status-bar-running-jobs"
              to="/pipelines/jobs"
            >
              <span
                aria-hidden="true"
                className="size-1.5 rounded-full bg-cobalt animate-pulse motion-reduce:animate-none"
              />
              <span className="font-mono tabular-nums">运行中 {activeJobCount}</span>
            </Link>
          </>
        ) : null}
      </div>

      {/* Right cluster: Orca-style Runtime Quotas & Usage Popover */}
      <div className="flex min-w-0 shrink-0 items-center gap-1">
        <Popover>
          <PopoverTrigger
            className="inline-flex h-5 cursor-pointer items-center gap-2.5 rounded px-1.5 text-[11px] text-foreground/75 outline-none transition-colors hover:bg-foreground/[0.06] hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring"
            data-testid="status-bar-quota-trigger"
          >
            {visibleProviders.length > 0 ? (
              visibleProviders.map((provider) => {
                const isWarn = provider.status === "warning";
                const isExhausted = provider.status === "exhausted";
                const primary = provider.primaryWindow;

                return (
                  <span
                    key={provider.id}
                    className={cn(
                      "inline-flex items-center gap-1.5",
                      isExhausted && "font-medium text-destructive",
                      isWarn && "font-medium text-amber-600 dark:text-amber-400",
                    )}
                    data-testid={`status-bar-provider-${provider.id}`}
                  >
                    {renderProviderBrandIcon(provider, "size-3 shrink-0")}
                    <span className="font-medium text-foreground/85">{provider.name}</span>
                    {primary ? (
                      <>
                        <span
                          aria-hidden="true"
                          className="hidden h-1 w-6 overflow-hidden rounded-full bg-border sm:inline-block"
                        >
                          <span
                            className={cn(
                              "block h-full rounded-full",
                              meterFillClass(primary.usedPercent),
                            )}
                            style={{ width: `${Math.max(4, Math.min(100, primary.usedPercent))}%` }}
                          />
                        </span>
                        <span className="font-mono text-[10.5px] tabular-nums">
                          {Math.round(primary.remainingPercent)}%
                        </span>
                      </>
                    ) : provider.credits && provider.credits.balance !== null ? (
                      <span className="font-mono text-[10.5px] tabular-nums">
                        {formatBalance(provider.credits.balance, provider.credits.currency)}
                      </span>
                    ) : provider.defaultModel ? (
                      <span className="hidden font-mono text-[10.5px] text-muted-foreground sm:inline">
                        {provider.defaultModel}
                      </span>
                    ) : null}
                  </span>
                );
              })
            ) : (
              <span className="inline-flex items-center gap-1">
                <Cpu className="size-3 opacity-70" />
                <span>运行时额度</span>
              </span>
            )}

            {hiddenCount > 0 ? (
              <span
                className="rounded bg-surface-2 px-1 font-mono text-[10px] text-muted-foreground"
                data-testid="status-bar-hidden-count"
              >
                +{hiddenCount}
              </span>
            ) : null}

            {quotas ? (
              <>
                <span aria-hidden="true" className="h-3 w-px bg-border/80" />
                <span
                  className="inline-flex items-center gap-1 font-mono text-[10.5px] tabular-nums"
                  data-testid="status-bar-today-tokens"
                >
                  <Gauge className="size-3 opacity-70" />
                  <span>今日 {formatTokens(quotas.todayTokens)}</span>
                </span>
              </>
            ) : null}
          </PopoverTrigger>

          <PopoverContent
            align="end"
            className="w-[360px] overflow-hidden rounded-xl border-border/80 p-0 shadow-lg"
            data-testid="status-bar-quota-popover"
            side="top"
            sideOffset={6}
          >
            <div className="flex items-center justify-between border-b border-border/70 px-3.5 py-2.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-semibold text-foreground">运行时额度与用量</span>
                <span className="rounded border border-border bg-surface-2 px-1.5 py-0.5 font-mono text-[10px] tabular-nums text-muted-foreground">
                  {visibleProviders.length}/{allProviders.length}
                </span>
              </div>
              <div className="flex items-center gap-1">
                {pinnedIds === null ? null : (
                  <Button
                    className="h-6 px-1.5 text-[10.5px] text-muted-foreground hover:text-foreground"
                    data-testid="status-bar-reset-pins"
                    size="sm"
                    type="button"
                    variant="ghost"
                    onClick={handleResetPins}
                  >
                    默认 3 项
                  </Button>
                )}
                <Button
                  aria-label="刷新运行时额度"
                  className="size-6 rounded-md text-muted-foreground hover:text-foreground"
                  data-testid="status-bar-quota-refresh"
                  disabled={loading}
                  size="icon-sm"
                  type="button"
                  variant="ghost"
                  onClick={handleRefreshClick}
                >
                  <RefreshCw className={cn("size-3", loading && "animate-spin")} />
                </Button>
              </div>
            </div>

            <div className="max-h-[360px] divide-y divide-border/60 overflow-y-auto">
              {allProviders.length === 0 ? (
                <div className="px-4 py-6 text-center text-xs text-muted-foreground">
                  {remoteWorkspace
                    ? `远程节点「${remoteWorkspace.name}」暂未检测到已登录的运行时订阅额度。`
                    : "当前工作区暂未检测到已登录的运行时订阅额度。"}
                </div>
              ) : (
                <>
                  {remoteWorkspace ? (
                    <div className="bg-surface-2/40 px-3.5 py-1.5 text-[10px] font-semibold uppercase tracking-[0.05em] text-muted-foreground">
                      远程节点 · {remoteWorkspace.name}
                    </div>
                  ) : null}
                  {allProviders.map((provider) => renderProviderCard(provider, "active"))}
                </>
              )}
            </div>

            <div className="flex items-center justify-between gap-2 border-t border-border/70 bg-surface-2/50 px-3.5 py-2 text-[11px]">
              <div className="flex items-center gap-2 font-mono text-[10.5px] tabular-nums text-muted-foreground">
                <span>
                  今日 {formatTokens(quotas?.todayTokens ?? 0)} ({quotas?.todayRuns ?? 0}次)
                </span>
                <span>·</span>
                <span>本月 {formatTokens(quotas?.monthTokens ?? 0)}</span>
              </div>
              <Link
                className="inline-flex shrink-0 items-center gap-0.5 font-medium text-foreground/85 transition-colors hover:text-foreground"
                to="/usage"
              >
                <span>用量</span>
                <ArrowUpRight className="size-3" />
              </Link>
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </footer>
  );
};
