import { describe, expect, it } from "vitest";
import {
  parseBigModelCodingPlanPayload,
  parseClaudeUsagePayload,
  parseCodexUsagePayload,
  parseCopilotUsagePayload,
  parseKimiUsagePayload,
  parseZCodeUsagePayload,
} from "../src/lib/modelQuotas";

describe("modelQuotas parsers", () => {
  const nowIso = "2026-12-30T00:00:00.000Z";

  it("parses Codex rate limit and credits balance", () => {
    const quota = parseCodexUsagePayload(
      {
        plan_type: "pro",
        rate_limit: {
          allowed: true,
          limit_reached: false,
          primary_window: {
            used_percent: 98,
            limit_window_seconds: 604_800,
            reset_after_seconds: 545_792,
            reset_at: 1_799_107_255,
          },
        },
        credits: {
          has_credits: true,
          unlimited: false,
          balance: "24838.8240415",
        },
      },
      nowIso,
    );

    expect(quota.id).toBe("codex");
    expect(quota.plan).toBe("Pro");
    expect(quota.status).toBe("exhausted");
    expect(quota.primaryWindow?.label).toBe("本周");
    expect(quota.primaryWindow?.usedPercent).toBe(98);
    expect(quota.primaryWindow?.remainingPercent).toBe(2);
    expect(quota.credits?.balance).toBe(24_838.82);
  });

  it("parses Kimi Code 5h and weekly windows", () => {
    const quota = parseKimiUsagePayload(
      {
        usage: {
          limit: "100",
          remaining: "82",
          resetTime: "2027-01-05T00:42:11.043268Z",
        },
        limits: [
          {
            window: { duration: 300, timeUnit: "TIME_UNIT_MINUTE" },
            detail: {
              limit: "100",
              remaining: "95",
              resetTime: "2026-12-30T05:00:00.000Z",
            },
          },
        ],
        usages: {
          limit_5h: { used_ratio: 0.05, reset_time: "2026-12-30T05:00:00.000Z" },
        },
      },
      nowIso,
    );

    expect(quota.id).toBe("kimi-code");
    expect(quota.status).toBe("ok");
    expect(quota.primaryWindow?.label).toBe("5 小时");
    expect(quota.primaryWindow?.remainingPercent).toBe(95);
    expect(quota.secondaryWindow?.label).toBe("本周");
    expect(quota.secondaryWindow?.remainingPercent).toBe(82);
  });

  it("parses Claude OAuth five_hour and seven_day windows", () => {
    const quota = parseClaudeUsagePayload(
      {
        five_hour: { utilization: 84, resets_at: "2026-12-30T04:00:00.000Z" },
        seven_day: { utilization: 35, resets_at: "2027-01-03T00:00:00.000Z" },
      },
      nowIso,
    );

    expect(quota.id).toBe("claude");
    expect(quota.status).toBe("warning");
    expect(quota.primaryWindow?.remainingPercent).toBe(16);
    expect(quota.secondaryWindow?.remainingPercent).toBe(65);
  });

  it("parses ZCode MCP usage snapshot", () => {
    const quota = parseZCodeUsagePayload(
      {
        code: 0,
        data: {
          server_time: 1_798_537_296,
          next_refresh_at: 1_798_560_000,
          level: "pro",
          total_usage: { used: 120, limit: 1000, remaining: 880 },
        },
      },
      nowIso,
    );

    expect(quota.id).toBe("zcode");
    expect(quota.name).toBe("ZCode");
    expect(quota.plan).toBe("Pro");
    expect(quota.status).toBe("ok");
    expect(quota.primaryWindow?.label).toBe("MCP 额度");
    expect(quota.primaryWindow?.remainingPercent).toBe(88);
    expect(quota.credits).toBeNull();
  });

  it("parses BigModel Coding Plan CREDIT_LIMIT 5h and weekly windows", () => {
    const quota = parseBigModelCodingPlanPayload(
      {
        code: 200,
        data: {
          level: "pro",
          limits: [
            {
              type: "CREDIT_LIMIT",
              unit: 3,
              number: 5,
              percentage: 38,
              nextResetTime: 1_798_568_229_988,
            },
            {
              type: "CREDIT_LIMIT",
              unit: 6,
              number: 1,
              percentage: 18,
              nextResetTime: 1_798_710_181_983,
            },
          ],
        },
      },
      nowIso,
    );

    expect(quota?.id).toBe("zcode");
    expect(quota?.plan).toBe("Pro");
    expect(quota?.status).toBe("ok");
    expect(quota?.primaryWindow?.label).toBe("5 小时");
    expect(quota?.primaryWindow?.remainingPercent).toBe(62);
    expect(quota?.secondaryWindow?.label).toBe("本周");
    expect(quota?.secondaryWindow?.remainingPercent).toBe(82);
  });

  it("parses GitHub Copilot Free and Pro quota snapshots", () => {
    const freeQuota = parseCopilotUsagePayload(
      {
        copilot_plan: "individual",
        access_type_sku: "free_limited_copilot",
        quota_reset_date_utc: "2027-01-01T00:00:00.000Z",
        quota_snapshots: {
          chat: { percent_remaining: 100, has_quota: true, unlimited: false, entitlement: 200 },
          completions: {
            percent_remaining: 99.2,
            has_quota: true,
            unlimited: false,
            entitlement: 2000,
          },
          premium_interactions: {
            percent_remaining: 0,
            has_quota: false,
            unlimited: false,
            entitlement: 0,
          },
        },
      },
      nowIso,
    );
    expect(freeQuota.id).toBe("copilot");
    expect(freeQuota.plan).toBe("Free");
    expect(freeQuota.primaryWindow?.label).toBe("对话");
    expect(freeQuota.primaryWindow?.remainingPercent).toBe(100);
    expect(freeQuota.secondaryWindow?.label).toBe("补全");
    expect(freeQuota.secondaryWindow?.remainingPercent).toBe(99.2);

    const proQuota = parseCopilotUsagePayload(
      {
        copilot_plan: "individual",
        access_type_sku: "plus_monthly_subscriber_quota",
        quota_reset_date_utc: "2027-01-01T00:00:00.000Z",
        quota_snapshots: {
          chat: { unlimited: true },
          completions: { unlimited: true },
          premium_interactions: {
            percent_remaining: 15,
            has_quota: true,
            unlimited: false,
            entitlement: 300,
          },
        },
      },
      nowIso,
    );
    expect(proQuota.plan).toBe("Pro");
    expect(proQuota.status).toBe("warning");
    expect(proQuota.primaryWindow?.label).toBe("高级请求");
    expect(proQuota.primaryWindow?.remainingPercent).toBe(15);
  });
});
