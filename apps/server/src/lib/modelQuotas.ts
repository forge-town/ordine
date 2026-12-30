import { execFileSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { err, ok, Result, ResultAsync } from "neverthrow";
import type {
  ModelQuotasResponse,
  ProviderQuota,
  ProviderQuotaStatus,
  QuotaWindow,
} from "@repo/schemas";

const CACHE_TTL_MS = 60_000;
const PROBE_TIMEOUT_MS = 6000;

const clampPercent = (value: number): number => {
  if (!Number.isFinite(value)) return 0;

  return Math.max(0, Math.min(100, Math.round(value * 10) / 10));
};

const toWindowStatus = (
  primary: QuotaWindow | null,
  secondary: QuotaWindow | null,
  limitReached = false,
): ProviderQuotaStatus => {
  if (limitReached) return "exhausted";
  const maxUsed = Math.max(primary?.usedPercent ?? 0, secondary?.usedPercent ?? 0);
  if (maxUsed >= 95) return "exhausted";
  if (maxUsed >= 80) return "warning";

  return "ok";
};

const labelForWindowSeconds = (seconds: number | undefined): string => {
  if (!seconds || !Number.isFinite(seconds)) return "当前周期";
  if (seconds <= 21_600) return "5 小时";
  if (seconds <= 90_000) return "今日";
  if (seconds <= 691_200) return "本周";

  return "周期";
};

const secondsUntilIso = (iso: string | null): number | null => {
  if (!iso) return null;
  const ts = Date.parse(iso);
  if (!Number.isFinite(ts)) return null;

  return Math.max(0, Math.floor((ts - Date.now()) / 1000));
};

const readJsonFile = (filePath: string): Record<string, unknown> | null => {
  if (!existsSync(filePath)) return null;
  const parsed = Result.fromThrowable(
    () => JSON.parse(readFileSync(filePath, "utf8")) as unknown,
    () => null,
  )();
  if (parsed.isErr() || typeof parsed.value !== "object" || parsed.value === null) return null;

  return parsed.value as Record<string, unknown>;
};

const fetchJson = async (
  url: string,
  headers: Record<string, string>,
): Promise<Result<{ status: number; data: Record<string, unknown> | null }, string>> => {
  const responseResult = await ResultAsync.fromPromise(
    fetch(url, {
      headers,
      signal: AbortSignal.timeout(PROBE_TIMEOUT_MS),
    }),
    (cause) => (cause instanceof Error ? cause.message : "请求失败"),
  );
  if (responseResult.isErr()) return err(responseResult.error);
  const response = responseResult.value;
  if (!response.ok) {
    return ok({ status: response.status, data: null });
  }
  const jsonResult = await ResultAsync.fromPromise(
    response.json() as Promise<unknown>,
    () => "响应 JSON 解析失败",
  );
  if (jsonResult.isErr()) return err(jsonResult.error);
  const payload =
    typeof jsonResult.value === "object" && jsonResult.value !== null
      ? (jsonResult.value as Record<string, unknown>)
      : null;

  return ok({ status: response.status, data: payload });
};

const capitalizePlan = (raw: unknown): string | null => {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const trimmed = raw.trim();

  return trimmed.charAt(0).toUpperCase() + trimmed.slice(1);
};

export const parseCodexUsagePayload = (
  data: Record<string, unknown>,
  nowIso: string,
): ProviderQuota => {
  const rateLimit =
    typeof data["rate_limit"] === "object" && data["rate_limit"] !== null
      ? (data["rate_limit"] as Record<string, unknown>)
      : null;
  const parseWindow = (id: string, raw: unknown): QuotaWindow | null => {
    if (typeof raw !== "object" || raw === null) return null;
    const obj = raw as Record<string, unknown>;
    const usedRaw = Number(obj["used_percent"]);
    if (!Number.isFinite(usedRaw)) return null;
    const usedPercent = clampPercent(usedRaw);
    const limitSeconds =
      typeof obj["limit_window_seconds"] === "number" ? obj["limit_window_seconds"] : undefined;
    const resetAtUnix = typeof obj["reset_at"] === "number" ? obj["reset_at"] : null;
    const resetAt =
      resetAtUnix && Number.isFinite(resetAtUnix)
        ? new Date(resetAtUnix * 1000).toISOString()
        : null;
    const resetAfterSeconds =
      typeof obj["reset_after_seconds"] === "number" && Number.isFinite(obj["reset_after_seconds"])
        ? Math.max(0, Math.floor(obj["reset_after_seconds"]))
        : secondsUntilIso(resetAt);

    return {
      id,
      label: labelForWindowSeconds(limitSeconds),
      usedPercent,
      remainingPercent: Math.max(0, Math.round((100 - usedPercent) * 10) / 10),
      resetAt,
      resetAfterSeconds,
    };
  };

  const primaryWindow = parseWindow("primary", rateLimit?.["primary_window"]);
  const secondaryWindow = parseWindow("secondary", rateLimit?.["secondary_window"]);
  const creditsObj =
    typeof data["credits"] === "object" && data["credits"] !== null
      ? (data["credits"] as Record<string, unknown>)
      : null;
  const parsedBalance =
    creditsObj && creditsObj["balance"] !== undefined && creditsObj["balance"] !== null
      ? Number(creditsObj["balance"])
      : Number.NaN;
  const credits = creditsObj
    ? {
        balance: Number.isFinite(parsedBalance) ? Math.round(parsedBalance * 100) / 100 : null,
        currency: "credits",
        unlimited: creditsObj["unlimited"] === true,
      }
    : null;
  const limitReached = rateLimit?.["limit_reached"] === true || rateLimit?.["allowed"] === false;

  return {
    id: "codex",
    provider: "codex",
    name: "Codex",
    plan: capitalizePlan(data["plan_type"]),
    status: toWindowStatus(primaryWindow, secondaryWindow, limitReached),
    primaryWindow,
    secondaryWindow,
    credits,
    defaultModel: null,
    errorMessage: null,
    updatedAt: nowIso,
  };
};

export const parseKimiUsagePayload = (
  data: Record<string, unknown>,
  nowIso: string,
): ProviderQuota => {
  const limits = Array.isArray(data["limits"]) ? data["limits"] : [];
  const firstLimit =
    limits[0] && typeof limits[0] === "object" ? (limits[0] as Record<string, unknown>) : null;
  const firstDetail =
    firstLimit && typeof firstLimit["detail"] === "object" && firstLimit["detail"] !== null
      ? (firstLimit["detail"] as Record<string, unknown>)
      : null;
  const usagesObj =
    typeof data["usages"] === "object" && data["usages"] !== null
      ? (data["usages"] as Record<string, unknown>)
      : null;
  const limit5h =
    usagesObj && typeof usagesObj["limit_5h"] === "object" && usagesObj["limit_5h"] !== null
      ? (usagesObj["limit_5h"] as Record<string, unknown>)
      : null;

  const parseDetailWindow = (
    id: string,
    label: string,
    detail: Record<string, unknown> | null,
    usedRatioFallback?: number,
    resetFallback?: string | null,
  ): QuotaWindow | null => {
    const limitVal = detail ? Number(detail["limit"]) : Number.NaN;
    const remainingVal = detail ? Number(detail["remaining"]) : Number.NaN;
    const resetAt =
      (typeof detail?.["resetTime"] === "string" ? detail["resetTime"] : null) ??
      resetFallback ??
      null;
    if (Number.isFinite(usedRatioFallback)) {
      const usedPercent = clampPercent((usedRatioFallback ?? 0) * 100);

      return {
        id,
        label,
        usedPercent,
        remainingPercent: Math.max(0, Math.round((100 - usedPercent) * 10) / 10),
        resetAt,
        resetAfterSeconds: secondsUntilIso(resetAt),
      };
    }
    if (!Number.isFinite(limitVal) || limitVal <= 0 || !Number.isFinite(remainingVal)) return null;
    const usedPercent = clampPercent(((limitVal - remainingVal) / limitVal) * 100);

    return {
      id,
      label,
      usedPercent,
      remainingPercent: Math.max(0, Math.round((100 - usedPercent) * 10) / 10),
      resetAt,
      resetAfterSeconds: secondsUntilIso(resetAt),
    };
  };

  const usedRatio5h =
    typeof limit5h?.["used_ratio"] === "number" ? limit5h["used_ratio"] : undefined;
  const reset5h = typeof limit5h?.["reset_time"] === "string" ? limit5h["reset_time"] : null;
  const primaryWindow = parseDetailWindow("5h", "5 小时", firstDetail, usedRatio5h, reset5h);
  const weeklyUsage =
    typeof data["usage"] === "object" && data["usage"] !== null
      ? (data["usage"] as Record<string, unknown>)
      : null;
  const secondaryWindow = parseDetailWindow("7d", "本周", weeklyUsage);

  return {
    id: "kimi-code",
    provider: "kimi",
    name: "Kimi Code",
    plan: "Coding Plan",
    status: toWindowStatus(primaryWindow, secondaryWindow),
    primaryWindow,
    secondaryWindow,
    credits: null,
    defaultModel: null,
    errorMessage: null,
    updatedAt: nowIso,
  };
};

export const parseClaudeUsagePayload = (
  data: Record<string, unknown>,
  nowIso: string,
): ProviderQuota => {
  const parseSlot = (id: string, label: string, raw: unknown): QuotaWindow | null => {
    if (typeof raw !== "object" || raw === null) return null;
    const obj = raw as Record<string, unknown>;
    const utilization = Number(obj["utilization"]);
    if (!Number.isFinite(utilization)) return null;
    const usedPercent = clampPercent(utilization);
    const resetAt = typeof obj["resets_at"] === "string" ? obj["resets_at"] : null;

    return {
      id,
      label,
      usedPercent,
      remainingPercent: Math.max(0, Math.round((100 - usedPercent) * 10) / 10),
      resetAt,
      resetAfterSeconds: secondsUntilIso(resetAt),
    };
  };
  const primaryWindow = parseSlot("5h", "5 小时", data["five_hour"]);
  const secondaryWindow = parseSlot("7d", "本周", data["seven_day"]);

  return {
    id: "claude",
    provider: "claude",
    name: "Claude",
    plan: "Claude Code",
    status: toWindowStatus(primaryWindow, secondaryWindow),
    primaryWindow,
    secondaryWindow,
    credits: null,
    defaultModel: null,
    errorMessage: null,
    updatedAt: nowIso,
  };
};

export const parseZCodeUsagePayload = (
  data: Record<string, unknown>,
  nowIso: string,
): ProviderQuota => {
  const inner =
    typeof data["data"] === "object" && data["data"] !== null
      ? (data["data"] as Record<string, unknown>)
      : data;
  const totalUsage =
    typeof inner["total_usage"] === "object" && inner["total_usage"] !== null
      ? (inner["total_usage"] as Record<string, unknown>)
      : null;
  const limitVal = totalUsage ? Number(totalUsage["limit"]) : Number.NaN;
  const remainingVal = totalUsage ? Number(totalUsage["remaining"]) : Number.NaN;
  const usedVal = totalUsage ? Number(totalUsage["used"]) : Number.NaN;
  const nextRefresh =
    typeof inner["next_refresh_at"] === "number" ? inner["next_refresh_at"] : null;
  const resetAt =
    nextRefresh && Number.isFinite(nextRefresh) ? new Date(nextRefresh * 1000).toISOString() : null;

  const primaryWindow: QuotaWindow | null =
    Number.isFinite(limitVal) && limitVal > 0 && Number.isFinite(remainingVal)
      ? (() => {
          const usedPercent = clampPercent(
            Number.isFinite(usedVal)
              ? (usedVal / limitVal) * 100
              : ((limitVal - remainingVal) / limitVal) * 100,
          );

          return {
            id: "zcode-mcp",
            label: "MCP 额度",
            usedPercent,
            remainingPercent: Math.max(0, Math.round((100 - usedPercent) * 10) / 10),
            resetAt,
            resetAfterSeconds: secondsUntilIso(resetAt),
          };
        })()
      : null;

  return {
    id: "zcode",
    provider: "zcode",
    name: "ZCode",
    plan: capitalizePlan(inner["level"]) ?? "Coding Plan",
    status: primaryWindow ? toWindowStatus(primaryWindow, null) : "configured",
    primaryWindow,
    secondaryWindow: null,
    credits: null,
    defaultModel: null,
    errorMessage: null,
    updatedAt: nowIso,
  };
};

const labelForBigModelLimit = (entry: Record<string, unknown>, index: number): string => {
  const typeName = typeof entry["type"] === "string" ? entry["type"] : "";
  if (typeName === "TIME_LIMIT") return "MCP 额度";
  const unit = Number(entry["unit"]);
  const num = Number(entry["number"]);
  if (unit === 3 && Number.isFinite(num) && num > 0) return `${num} 小时`;
  if (unit === 4 && Number.isFinite(num) && num > 0) return num === 1 ? "今日" : `${num} 天`;
  if (unit === 6 && Number.isFinite(num) && num > 0) return num === 1 ? "本周" : `${num} 周`;
  if (unit === 5 && Number.isFinite(num) && num > 0) return num === 1 ? "本月" : `${num} 月`;

  return index === 0 ? "5 小时" : "本周";
};

export const parseBigModelCodingPlanPayload = (
  payload: Record<string, unknown>,
  nowIso: string,
): ProviderQuota | null => {
  const dataObj =
    typeof payload["data"] === "object" && payload["data"] !== null
      ? (payload["data"] as Record<string, unknown>)
      : payload;
  const limits = Array.isArray(dataObj["limits"]) ? dataObj["limits"] : [];
  const parsedWindows: { rank: number; window: QuotaWindow }[] = [];

  for (const [index, candidate] of limits.entries()) {
    if (typeof candidate !== "object" || candidate === null) continue;
    const entry = candidate as Record<string, unknown>;
    const pctRaw = Number(entry["percentage"]);
    if (!Number.isFinite(pctRaw)) continue;
    const usedPercent = clampPercent(pctRaw);
    const nextResetMs = typeof entry["nextResetTime"] === "number" ? entry["nextResetTime"] : null;
    const resetAt =
      nextResetMs && Number.isFinite(nextResetMs) ? new Date(nextResetMs).toISOString() : null;
    const typeName = typeof entry["type"] === "string" ? entry["type"] : "";
    const unit = Number(entry["unit"]);
    const rank =
      typeName === "TIME_LIMIT"
        ? 90
        : unit === 3
          ? 10
          : unit === 4
            ? 20
            : unit === 6
              ? 30
              : unit === 5
                ? 40
                : 50 + index;

    parsedWindows.push({
      rank,
      window: {
        id: `${typeName.toLowerCase() || "limit"}-${unit || index}`,
        label: labelForBigModelLimit(entry, index),
        usedPercent,
        remainingPercent: Math.max(0, Math.round((100 - usedPercent) * 10) / 10),
        resetAt,
        resetAfterSeconds: secondsUntilIso(resetAt),
      },
    });
  }

  parsedWindows.sort((left, right) => left.rank - right.rank);
  const primaryWindow = parsedWindows[0]?.window ?? null;
  const secondaryWindow = parsedWindows[1]?.window ?? null;
  if (!primaryWindow && !secondaryWindow) return null;

  return {
    id: "zcode",
    provider: "zcode",
    name: "ZCode",
    plan: capitalizePlan(dataObj["level"]) ?? "Coding Plan",
    status: toWindowStatus(primaryWindow, secondaryWindow),
    primaryWindow,
    secondaryWindow,
    credits: null,
    defaultModel: null,
    errorMessage: null,
    updatedAt: nowIso,
  };
};

const probeBigModelCodingPlanQuota = async (
  nowIso: string,
  runtimeEnv: Readonly<Record<string, string>>,
): Promise<ProviderQuota | null> => {
  const apiKey =
    runtimeEnv["BIGMODEL_API_KEY"] ||
    runtimeEnv["ZHIPU_API_KEY"] ||
    runtimeEnv["GLM_API_KEY"] ||
    process.env["BIGMODEL_API_KEY"] ||
    process.env["ZHIPU_API_KEY"] ||
    process.env["GLM_API_KEY"] ||
    "";
  if (!apiKey.trim()) return null;
  const fetched = await fetchJson("https://open.bigmodel.cn/api/monitor/usage/quota/limit", {
    Authorization: `Bearer ${apiKey.trim()}`,
    Accept: "application/json",
  });
  if (fetched.isErr() || !fetched.value.data) {
    return {
      id: "zcode",
      provider: "zcode",
      name: "ZCode",
      plan: "Coding Plan",
      status: "error",
      primaryWindow: null,
      secondaryWindow: null,
      credits: null,
      defaultModel: null,
      errorMessage: fetched.isErr() ? fetched.error : `HTTP ${fetched.value.status}`,
      updatedAt: nowIso,
    };
  }

  return parseBigModelCodingPlanPayload(fetched.value.data, nowIso);
};

const probeZCodeQuota = async (
  home: string,
  nowIso: string,
  runtimeEnv: Readonly<Record<string, string>>,
): Promise<ProviderQuota | null> => {
  const direct = await probeBigModelCodingPlanQuota(nowIso, runtimeEnv);
  if (direct) return direct;
  const zcodeRoot = join(home, ".zcode");
  if (!existsSync(zcodeRoot)) return null;
  const logsDir = join(zcodeRoot, "v2", "logs");
  if (existsSync(logsDir)) {
    const filesResult = Result.fromThrowable(
      () =>
        readdirSync(logsDir)
          .filter((name) => name.endsWith(".log"))
          .sort()
          .reverse()
          .slice(0, 3),
      () => [] as string[],
    )();
    const files = filesResult.isOk() ? filesResult.value : [];
    for (const file of files) {
      const contentResult = Result.fromThrowable(
        () => readFileSync(join(logsDir, file), "utf8"),
        () => "",
      )();
      const content = contentResult.isOk() ? contentResult.value : "";
      const marker = "官方 MCP 额度响应 ";
      const lastIndex = content.lastIndexOf(marker);
      if (lastIndex === -1) continue;
      const lineEnd = content.indexOf("\n", lastIndex);
      const jsonSlice = (
        lineEnd === -1
          ? content.slice(lastIndex + marker.length)
          : content.slice(lastIndex + marker.length, lineEnd)
      ).trim();
      const outer = Result.fromThrowable(
        () => JSON.parse(jsonSlice) as Record<string, unknown>,
        () => null,
      )();
      if (outer.isErr() || !outer.value) continue;
      const bodyRaw = outer.value["body"];
      if (typeof bodyRaw !== "string") continue;
      const inner = Result.fromThrowable(
        () => JSON.parse(bodyRaw) as Record<string, unknown>,
        () => null,
      )();
      if (inner.isOk() && inner.value) {
        return parseZCodeUsagePayload(inner.value, nowIso);
      }
    }
  }

  return {
    id: "zcode",
    provider: "zcode",
    name: "ZCode",
    plan: "Coding Plan",
    status: "configured",
    primaryWindow: null,
    secondaryWindow: null,
    credits: null,
    defaultModel: null,
    errorMessage: null,
    updatedAt: nowIso,
  };
};

export const parseCopilotUsagePayload = (
  data: Record<string, unknown>,
  nowIso: string,
): ProviderQuota => {
  const sku = typeof data["access_type_sku"] === "string" ? data["access_type_sku"] : "";
  const rawPlan = typeof data["copilot_plan"] === "string" ? data["copilot_plan"] : "";
  const plan = sku.includes("free")
    ? "Free"
    : rawPlan === "individual_pro"
      ? "Pro+"
      : rawPlan === "individual"
        ? "Pro"
        : capitalizePlan(rawPlan);
  const resetAt =
    (typeof data["quota_reset_date_utc"] === "string" ? data["quota_reset_date_utc"] : null) ??
    (typeof data["quota_reset_date"] === "string"
      ? `${data["quota_reset_date"]}T00:00:00.000Z`
      : null);
  const resetAfterSeconds = secondsUntilIso(resetAt);
  const snapshots =
    typeof data["quota_snapshots"] === "object" && data["quota_snapshots"] !== null
      ? (data["quota_snapshots"] as Record<string, unknown>)
      : null;

  const parseSnapshot = (id: string, label: string, key: string): QuotaWindow | null => {
    const raw = snapshots?.[key];
    if (typeof raw !== "object" || raw === null) return null;
    const obj = raw as Record<string, unknown>;
    if (obj["unlimited"] === true) return null;
    const entitlement = Number(obj["entitlement"]);
    const hasQuota = obj["has_quota"] === true || (Number.isFinite(entitlement) && entitlement > 0);
    if (!hasQuota) return null;
    const pctRemainingRaw = Number(obj["percent_remaining"]);
    if (!Number.isFinite(pctRemainingRaw)) return null;
    const remainingPercent = clampPercent(pctRemainingRaw);
    const usedPercent = Math.max(0, Math.round((100 - remainingPercent) * 10) / 10);

    return {
      id,
      label,
      usedPercent,
      remainingPercent,
      resetAt,
      resetAfterSeconds,
    };
  };

  const candidates = [
    parseSnapshot("premium", "高级请求", "premium_interactions"),
    parseSnapshot("chat", "对话", "chat"),
    parseSnapshot("completions", "补全", "completions"),
  ].filter((item): item is QuotaWindow => item !== null);

  const primaryWindow = candidates[0] ?? null;
  const secondaryWindow = candidates[1] ?? null;

  return {
    id: "copilot",
    provider: "copilot",
    name: "Copilot",
    plan,
    status: primaryWindow ? toWindowStatus(primaryWindow, secondaryWindow) : "ok",
    primaryWindow,
    secondaryWindow,
    credits: null,
    defaultModel: null,
    errorMessage: null,
    updatedAt: nowIso,
  };
};

const readCopilotToken = (
  home: string,
  runtimeEnv: Readonly<Record<string, string>>,
): string | null => {
  const envOverride = runtimeEnv["GITHUB_TOKEN"] || runtimeEnv["GH_TOKEN"] || "";
  if (envOverride.trim()) return envOverride.trim();
  const copilotConfigFiles = [
    join(home, ".config", "github-copilot", "apps.json"),
    join(home, ".config", "github-copilot", "hosts.json"),
  ];
  for (const filePath of copilotConfigFiles) {
    const obj = readJsonFile(filePath);
    if (!obj) continue;
    for (const val of Object.values(obj)) {
      if (typeof val === "object" && val !== null) {
        const oauthToken = (val as Record<string, unknown>)["oauth_token"];
        if (typeof oauthToken === "string" && oauthToken.trim()) return oauthToken.trim();
      }
    }
  }
  const ghResult = Result.fromThrowable(
    () =>
      execFileSync("gh", ["auth", "token"], {
        encoding: "utf8",
        timeout: 2500,
        stdio: ["ignore", "pipe", "ignore"],
        env: {
          ...process.env,
          PATH: `${process.env["PATH"] ?? ""}:/opt/homebrew/bin:/usr/local/bin`,
        },
      }).trim(),
    () => "",
  )();
  if (ghResult.isOk() && ghResult.value) return ghResult.value;
  const envToken = process.env["GITHUB_TOKEN"] || process.env["GH_TOKEN"] || "";

  return envToken.trim() || null;
};

const probeCopilotQuota = async (
  home: string,
  nowIso: string,
  runtimeEnv: Readonly<Record<string, string>>,
): Promise<ProviderQuota | null> => {
  const token = readCopilotToken(home, runtimeEnv);
  if (!token) return null;
  const fetched = await fetchJson("https://api.github.com/copilot_internal/user", {
    Authorization: `token ${token}`,
    Accept: "application/json",
    "Editor-Version": "vscode/1.99.0",
    "Editor-Plugin-Version": "copilot/1.300.0",
    "User-Agent": "GitHubCopilotChat/0.26.7",
  });
  if (fetched.isErr() || !fetched.value.data) {
    if (
      !fetched.isErr() &&
      (fetched.value.status === 401 || fetched.value.status === 403 || fetched.value.status === 404)
    ) {
      return null;
    }

    return {
      id: "copilot",
      provider: "copilot",
      name: "Copilot",
      plan: null,
      status: "error",
      primaryWindow: null,
      secondaryWindow: null,
      credits: null,
      defaultModel: null,
      errorMessage: fetched.isErr() ? fetched.error : `HTTP ${fetched.value.status}`,
      updatedAt: nowIso,
    };
  }

  return parseCopilotUsagePayload(fetched.value.data, nowIso);
};

const probeCodexQuota = async (home: string, nowIso: string): Promise<ProviderQuota | null> => {
  const auth = readJsonFile(join(home, ".codex", "auth.json"));
  const tokens =
    auth && typeof auth["tokens"] === "object" && auth["tokens"] !== null
      ? (auth["tokens"] as Record<string, unknown>)
      : null;
  const accessToken = typeof tokens?.["access_token"] === "string" ? tokens["access_token"] : null;
  if (!accessToken) return null;
  const accountId = typeof tokens?.["account_id"] === "string" ? tokens["account_id"] : null;
  const fetched = await fetchJson("https://chatgpt.com/backend-api/wham/usage", {
    Authorization: `Bearer ${accessToken}`,
    ...(accountId ? { "ChatGPT-Account-Id": accountId } : {}),
    "User-Agent": "codex-cli",
    Accept: "application/json",
  });
  if (fetched.isErr() || !fetched.value.data) {
    return {
      id: "codex",
      provider: "codex",
      name: "Codex",
      plan: null,
      status: "error",
      primaryWindow: null,
      secondaryWindow: null,
      credits: null,
      defaultModel: null,
      errorMessage: fetched.isErr() ? fetched.error : `HTTP ${fetched.value.status}`,
      updatedAt: nowIso,
    };
  }

  return parseCodexUsagePayload(fetched.value.data, nowIso);
};

const probeKimiCodeQuota = async (
  home: string,
  nowIso: string,
  runtimeEnv: Readonly<Record<string, string>> = {},
): Promise<ProviderQuota | null> => {
  const settings = readJsonFile(join(home, ".claude", "settings.json"));
  const envObj =
    settings && typeof settings["env"] === "object" && settings["env"] !== null
      ? (settings["env"] as Record<string, unknown>)
      : null;
  const configuredBaseUrl =
    runtimeEnv["ANTHROPIC_BASE_URL"] ??
    (typeof envObj?.["ANTHROPIC_BASE_URL"] === "string" ? envObj["ANTHROPIC_BASE_URL"] : "");
  const configuredKimiKey =
    runtimeEnv["KIMI_API_KEY"]?.trim() ||
    runtimeEnv["MOONSHOT_API_KEY"]?.trim() ||
    (configuredBaseUrl.includes("kimi.com")
      ? runtimeEnv["ANTHROPIC_AUTH_TOKEN"]?.trim() ||
        (typeof envObj?.["ANTHROPIC_AUTH_TOKEN"] === "string"
          ? envObj["ANTHROPIC_AUTH_TOKEN"].trim()
          : "")
      : "");
  const token = configuredKimiKey;
  if (!token) return null;

  const fetched = await fetchJson("https://api.kimi.com/coding/v1/usages", {
    Authorization: `Bearer ${token}`,
    "User-Agent": "claude-code/1.0",
    Accept: "application/json",
  });
  if (fetched.isErr() || !fetched.value.data) {
    return {
      id: "kimi-code",
      provider: "kimi",
      name: "Kimi Code",
      plan: "Coding Plan",
      status: "error",
      primaryWindow: null,
      secondaryWindow: null,
      credits: null,
      defaultModel: null,
      errorMessage: fetched.isErr() ? fetched.error : `HTTP ${fetched.value.status}`,
      updatedAt: nowIso,
    };
  }

  return parseKimiUsagePayload(fetched.value.data, nowIso);
};

const readClaudeOAuthToken = (home: string): string | null => {
  const fileCreds = readJsonFile(join(home, ".claude", ".credentials.json"));
  const fileOauth =
    fileCreds &&
    typeof fileCreds["claudeAiOauth"] === "object" &&
    fileCreds["claudeAiOauth"] !== null
      ? (fileCreds["claudeAiOauth"] as Record<string, unknown>)
      : null;
  if (typeof fileOauth?.["accessToken"] === "string" && fileOauth["accessToken"]) {
    return fileOauth["accessToken"];
  }
  if (process.platform !== "darwin") return null;
  const keychainResult = Result.fromThrowable(
    () =>
      execFileSync("security", ["find-generic-password", "-s", "Claude Code-credentials", "-w"], {
        encoding: "utf8",
        timeout: 2500,
        stdio: ["ignore", "pipe", "ignore"],
      }).trim(),
    () => null,
  )();
  if (keychainResult.isErr() || !keychainResult.value) return null;
  const parsed = Result.fromThrowable(
    () => JSON.parse(keychainResult.value) as Record<string, unknown>,
    () => null,
  )();
  if (parsed.isErr() || !parsed.value) return null;
  const oauth =
    typeof parsed.value["claudeAiOauth"] === "object" && parsed.value["claudeAiOauth"] !== null
      ? (parsed.value["claudeAiOauth"] as Record<string, unknown>)
      : null;
  if (typeof oauth?.["accessToken"] === "string" && oauth["accessToken"]) {
    return oauth["accessToken"];
  }

  return typeof parsed.value["accessToken"] === "string" && parsed.value["accessToken"]
    ? parsed.value["accessToken"]
    : null;
};

const probeClaudeOAuthQuota = async (
  home: string,
  nowIso: string,
): Promise<ProviderQuota | null> => {
  const token = readClaudeOAuthToken(home);
  if (!token) return null;
  const fetched = await fetchJson("https://api.anthropic.com/api/oauth/usage", {
    Authorization: `Bearer ${token}`,
    "anthropic-beta": "oauth-2025-04-20",
    Accept: "application/json",
  });
  if (fetched.isErr() || !fetched.value.data) {
    return {
      id: "claude",
      provider: "claude",
      name: "Claude",
      plan: "Claude Code",
      status: "error",
      primaryWindow: null,
      secondaryWindow: null,
      credits: null,
      defaultModel: null,
      errorMessage: fetched.isErr() ? fetched.error : `HTTP ${fetched.value.status}`,
      updatedAt: nowIso,
    };
  }

  return parseClaudeUsagePayload(fetched.value.data, nowIso);
};

const probeDeepSeekQuota = async (
  home: string,
  nowIso: string,
  runtimeEnv: Readonly<Record<string, string>>,
): Promise<ProviderQuota | null> => {
  const piAuth = readJsonFile(join(home, ".pi", "agent", "auth.json"));
  const dsAuth =
    piAuth && typeof piAuth["deepseek"] === "object" && piAuth["deepseek"] !== null
      ? (piAuth["deepseek"] as Record<string, unknown>)
      : null;
  const key =
    runtimeEnv["DEEPSEEK_API_KEY"] ||
    (typeof dsAuth?.["key"] === "string" && dsAuth["key"]) ||
    process.env["DEEPSEEK_API_KEY"] ||
    "";
  if (!key) return null;
  const fetched = await fetchJson("https://api.deepseek.com/user/balance", {
    Authorization: `Bearer ${key}`,
    Accept: "application/json",
  });
  if (fetched.isErr() || !fetched.value.data) return null;
  const infos = Array.isArray(fetched.value.data["balance_infos"])
    ? fetched.value.data["balance_infos"]
    : [];
  const first =
    infos[0] && typeof infos[0] === "object" ? (infos[0] as Record<string, unknown>) : null;
  const balance = first ? Number(first["total_balance"]) : Number.NaN;
  const currency = typeof first?.["currency"] === "string" ? first["currency"] : "CNY";

  return {
    id: "deepseek",
    provider: "deepseek",
    name: "DeepSeek",
    plan: "API",
    status: Number.isFinite(balance) && balance <= 5 ? "warning" : "ok",
    primaryWindow: null,
    secondaryWindow: null,
    credits: Number.isFinite(balance)
      ? { balance: Math.round(balance * 100) / 100, currency, unlimited: false }
      : null,
    defaultModel: null,
    errorMessage: null,
    updatedAt: nowIso,
  };
};

const collectPiRuntime = (home: string, nowIso: string): ProviderQuota | null => {
  const piDir = join(home, ".pi", "agent");
  if (!existsSync(piDir)) return null;
  const piSettings = readJsonFile(join(piDir, "settings.json"));
  const modelsConfig = readJsonFile(join(piDir, "models.json"));
  const defaultModel =
    typeof piSettings?.["defaultModel"] === "string" && piSettings["defaultModel"].trim()
      ? piSettings["defaultModel"].trim()
      : null;
  const providersObj =
    modelsConfig &&
    typeof modelsConfig["providers"] === "object" &&
    modelsConfig["providers"] !== null
      ? (modelsConfig["providers"] as Record<string, unknown>)
      : null;
  const fallbackModel = (() => {
    if (!providersObj) return null;
    for (const rawConfig of Object.values(providersObj)) {
      const cfg =
        typeof rawConfig === "object" && rawConfig !== null
          ? (rawConfig as Record<string, unknown>)
          : null;
      const models = Array.isArray(cfg?.["models"]) ? cfg["models"] : [];
      const firstId =
        models[0] && typeof models[0] === "object"
          ? ((models[0] as Record<string, unknown>)["id"] as string | undefined)
          : undefined;
      if (firstId) return firstId;
    }

    return null;
  })();

  return {
    id: "pi-agent",
    provider: "pi-agent",
    name: "Pi",
    plan: null,
    status: "configured",
    primaryWindow: null,
    secondaryWindow: null,
    credits: null,
    defaultModel: defaultModel ?? fallbackModel,
    errorMessage: null,
    updatedAt: nowIso,
  };
};

type CachedQuotas = {
  expiresAt: number;
  data: ModelQuotasResponse;
};

const cacheState: { current: CachedQuotas | null } = { current: null };

export const invalidateModelQuotasCache = () => {
  cacheState.current = null;
};

export const collectModelQuotas = async (options: {
  forceRefresh?: boolean;
  getSummary: (range: {
    from: Date;
    to: Date;
  }) => Promise<{ runCount: number; totalTokens: number }>;
  home?: string;
  runtimeEnv?: Readonly<Record<string, string>>;
}): Promise<ModelQuotasResponse> => {
  const nowMs = Date.now();
  if (!options.forceRefresh && cacheState.current && cacheState.current.expiresAt > nowMs) {
    return cacheState.current.data;
  }
  const now = new Date(nowMs);
  const nowIso = now.toISOString();
  const home = options.home ?? homedir();
  const runtimeEnv = options.runtimeEnv ?? {};
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

  const [codex, kimiCode, copilot, zcode, claudeOAuth, deepseek, todaySummary, monthSummary] =
    await Promise.all([
      probeCodexQuota(home, nowIso),
      probeKimiCodeQuota(home, nowIso, runtimeEnv),
      probeCopilotQuota(home, nowIso, runtimeEnv),
      probeZCodeQuota(home, nowIso, runtimeEnv),
      probeClaudeOAuthQuota(home, nowIso),
      probeDeepSeekQuota(home, nowIso, runtimeEnv),
      ResultAsync.fromPromise(options.getSummary({ from: startOfToday, to: now }), () => ({
        runCount: 0,
        totalTokens: 0,
      })).unwrapOr({ runCount: 0, totalTokens: 0 }),
      ResultAsync.fromPromise(options.getSummary({ from: startOfMonth, to: now }), () => ({
        runCount: 0,
        totalTokens: 0,
      })).unwrapOr({ runCount: 0, totalTokens: 0 }),
    ]);

  const piRuntime = collectPiRuntime(home, nowIso);
  const providers = [codex, kimiCode, copilot, zcode, claudeOAuth, deepseek, piRuntime].filter(
    (item): item is ProviderQuota => item !== null,
  );

  const data: ModelQuotasResponse = {
    providers,
    todayTokens: Math.max(0, Math.round(todaySummary.totalTokens)),
    todayRuns: Math.max(0, Math.round(todaySummary.runCount)),
    monthTokens: Math.max(0, Math.round(monthSummary.totalTokens)),
    monthRuns: Math.max(0, Math.round(monthSummary.runCount)),
    fetchedAt: nowIso,
  };

  cacheState.current = {
    expiresAt: nowMs + CACHE_TTL_MS,
    data,
  };

  return data;
};
