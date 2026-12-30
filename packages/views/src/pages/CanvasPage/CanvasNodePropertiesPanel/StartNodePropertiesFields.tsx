import { useState } from "react";
import { Check, Copy, RefreshCw, Terminal } from "lucide-react";
import type { StartHttpAuthMode, StartNodeData, StartTriggerType } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@repo/ui/select";
import { Textarea } from "@repo/ui/textarea";
import { useStore } from "zustand";
import { useOptionalPlatform } from "../../../platform";
import { toastStore } from "../../../store/toastStore";
import { useCanvasPageStore } from "../_store";
import { fieldId } from "./nodePropertyLabels";

export interface StartNodePropertiesFieldsProps {
  data: StartNodeData;
  nodeId: string;
  onUpdate: (patch: Partial<StartNodeData>) => void;
}

const TRIGGER_LABELS: Record<StartTriggerType, string> = {
  manual: "手动触发（在界面点击播放）",
  http: "HTTP Webhook 接口触发",
  schedule: "定时自动运行（Cron）",
};

const AUTH_LABELS: Record<StartHttpAuthMode, string> = {
  webhook_token: "API 密钥 + 节点 Webhook Token",
  bearer: "全局 API 密钥（设置 → API 密钥）",
  none: "仅校验全局 API 密钥",
};

const CRON_PRESETS = [
  { label: "每小时", value: "0 * * * *" },
  { label: "每天 09:00", value: "0 9 * * *" },
  { label: "每周一 09:00", value: "0 9 * * 1" },
];

const resolveTriggerUrl = (
  apiBaseUrl: string | undefined,
  pipelineId: string | null = null,
): string => {
  const targetId = pipelineId && pipelineId.length > 0 ? pipelineId : "<pipeline-id>";
  const raw = apiBaseUrl?.trim() ?? "";
  if (raw.startsWith("http://") || raw.startsWith("https://")) {
    const clean = raw.replace(/\/api\/?$/u, "").replace(/\/$/u, "");

    return `${clean}/api/triggers/${targetId}`;
  }
  const origin =
    typeof globalThis.location?.origin === "string"
      ? globalThis.location.origin
      : "http://127.0.0.1:19433";

  return `${origin}/api/triggers/${targetId}`;
};

export const StartNodePropertiesFields = ({
  data,
  nodeId,
  onUpdate,
}: StartNodePropertiesFieldsProps) => {
  const store = useCanvasPageStore();
  const pipelineId = useStore(store, (state) => state.pipelineId);
  const platform = useOptionalPlatform();
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const triggerType = data.triggerType ?? "manual";
  const httpMethod = data.httpMethod ?? "POST";
  const httpAuthMode = data.httpAuthMode ?? "webhook_token";
  const payloadFormat = data.payloadFormat ?? "text";
  const triggerUrl = resolveTriggerUrl(platform?.apiBaseUrl, pipelineId);

  const handleCopyValue = (key: string, value: string, label: string) => {
    void (platform?.copyText(value) ?? navigator.clipboard?.writeText(value));
    setCopiedKey(key);
    toastStore.getState().addToast({ type: "success", title: `已复制${label}` });
    setTimeout(() => setCopiedKey((current) => (current === key ? null : current)), 1500);
  };

  const handleCronPresetClick = (cron: string) => {
    onUpdate({ cronExpression: cron });
  };

  const handleRegenerateToken = () => {
    const token = `ord_wh_${crypto.randomUUID().replaceAll("-", "")}`;
    onUpdate({ webhookToken: token });
  };

  const handleTriggerTypeChange = (value: string | null) => {
    if (!value) return;
    const next = value as StartTriggerType;
    onUpdate({
      triggerType: next,
      ...(next === "http" && !data.webhookToken
        ? { webhookToken: `ord_wh_${crypto.randomUUID().replaceAll("-", "")}` }
        : {}),
    });
  };

  const handleMethodChange = (value: string | null) => {
    if (value === "POST" || value === "PUT") onUpdate({ httpMethod: value });
  };

  const handleAuthModeChange = (value: string | null) => {
    if (value === "webhook_token" || value === "bearer" || value === "none") {
      onUpdate({ httpAuthMode: value });
    }
  };

  const handlePayloadFormatChange = (value: string | null) => {
    if (value === "text" || value === "json") onUpdate({ payloadFormat: value });
  };

  const handleTokenInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate({ webhookToken: event.target.value });
  };

  const handleCronInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate({ cronExpression: event.target.value });
  };

  const handleDefaultPayloadChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    onUpdate({ defaultPayload: event.target.value });
  };

  const handleDescriptionChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    onUpdate({ description: event.target.value });
  };

  const buildCurlSnippet = (wait: boolean): string => {
    const url = wait ? `${triggerUrl}?wait=true` : triggerUrl;
    const apiKeyHeader = " -H 'Authorization: Bearer <YOUR_API_KEY>'";
    const extraWebhookHeader =
      httpAuthMode === "webhook_token" && data.webhookToken
        ? ` -H 'X-Ordine-Webhook-Token: ${data.webhookToken}'`
        : "";
    const contentType = payloadFormat === "json" ? "application/json" : "text/plain";
    const sampleBody =
      data.defaultPayload?.trim() ||
      (payloadFormat === "json" ? '{"input":"hello"}' : "trigger payload");

    return `curl -X ${httpMethod} '${url}'${apiKeyHeader}${extraWebhookHeader} -H 'Content-Type: ${contentType}' -d '${sampleBody.replaceAll("'", "'\\''")}'`;
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label
          className="text-xs font-medium text-muted-foreground"
          htmlFor={fieldId(nodeId, "triggerType")}
        >
          触发方式
        </Label>
        <Select value={triggerType} onValueChange={handleTriggerTypeChange}>
          <SelectTrigger data-testid="start-trigger-type" id={fieldId(nodeId, "triggerType")}>
            <span className="truncate">{TRIGGER_LABELS[triggerType]}</span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="manual">{TRIGGER_LABELS.manual}</SelectItem>
            <SelectItem value="http">{TRIGGER_LABELS.http}</SelectItem>
            <SelectItem value="schedule">{TRIGGER_LABELS.schedule}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {triggerType === "http" ? (
        <div className="space-y-2.5 rounded-lg border border-border/70 bg-surface-2/40 p-2.5">
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <Label className="text-xs font-medium text-muted-foreground">HTTP 触发地址</Label>
              <Button
                className="h-6 gap-1 px-1.5 text-[11px]"
                size="sm"
                type="button"
                variant="ghost"
                onClick={() => handleCopyValue("url", triggerUrl, "触发 URL")}
              >
                {copiedKey === "url" ? (
                  <Check className="size-3 text-emerald-600" />
                ) : (
                  <Copy className="size-3" />
                )}
                <span>复制</span>
              </Button>
            </div>
            <div className="break-all rounded-md border border-border bg-background px-2 py-1.5 font-mono text-[10.5px] text-foreground">
              {triggerUrl}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-muted-foreground">HTTP 方法</Label>
              <Select value={httpMethod} onValueChange={handleMethodChange}>
                <SelectTrigger className="h-8 text-xs">
                  <span>{httpMethod}</span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="POST">POST</SelectItem>
                  <SelectItem value="PUT">PUT</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-muted-foreground">Payload 格式</Label>
              <Select value={payloadFormat} onValueChange={handlePayloadFormatChange}>
                <SelectTrigger className="h-8 text-xs">
                  <span>{payloadFormat === "json" ? "JSON" : "Text"}</span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="text">Text</SelectItem>
                  <SelectItem value="json">JSON</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-muted-foreground">接口鉴权</Label>
            <Select value={httpAuthMode} onValueChange={handleAuthModeChange}>
              <SelectTrigger className="h-8 text-xs">
                <span className="truncate">{AUTH_LABELS[httpAuthMode]}</span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="bearer">{AUTH_LABELS.bearer}</SelectItem>
                <SelectItem value="webhook_token">{AUTH_LABELS.webhook_token}</SelectItem>
                <SelectItem value="none">{AUTH_LABELS.none}</SelectItem>
              </SelectContent>
            </Select>
            <p className="text-[10.5px] text-muted-foreground">
              所有外部请求都必须携带「设置 → API 密钥」中已启用的密钥。
            </p>
          </div>

          {httpAuthMode === "webhook_token" ? (
            <div className="space-y-1">
              <Label className="text-xs font-medium text-muted-foreground">Webhook Token</Label>
              <div className="flex items-center gap-1">
                <Input
                  className="h-8 flex-1 font-mono text-[11px]"
                  value={data.webhookToken ?? ""}
                  onChange={handleTokenInputChange}
                />
                <Button
                  aria-label="复制 Token"
                  className="size-8 shrink-0"
                  size="icon-sm"
                  type="button"
                  variant="outline"
                  onClick={() => handleCopyValue("token", data.webhookToken ?? "", "Webhook Token")}
                >
                  {copiedKey === "token" ? (
                    <Check className="size-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="size-3.5" />
                  )}
                </Button>
                <Button
                  aria-label="重新生成 Token"
                  className="size-8 shrink-0"
                  size="icon-sm"
                  type="button"
                  variant="outline"
                  onClick={handleRegenerateToken}
                >
                  <RefreshCw className="size-3.5" />
                </Button>
              </div>
            </div>
          ) : null}

          <div className="flex flex-wrap gap-1.5 pt-1">
            <Button
              className="h-7 flex-1 gap-1 text-[11px]"
              size="sm"
              type="button"
              variant="outline"
              onClick={() => handleCopyValue("curl-async", buildCurlSnippet(false), "异步 cURL")}
            >
              <Terminal className="size-3" />
              <span>复制异步 cURL</span>
            </Button>
            <Button
              className="h-7 flex-1 gap-1 text-[11px]"
              size="sm"
              type="button"
              variant="outline"
              onClick={() => handleCopyValue("curl-sync", buildCurlSnippet(true), "同步 cURL")}
            >
              <Terminal className="size-3" />
              <span>复制同步 cURL</span>
            </Button>
          </div>
        </div>
      ) : null}

      {triggerType === "schedule" ? (
        <div className="space-y-2 rounded-lg border border-border/70 bg-surface-2/40 p-2.5">
          <div className="space-y-1">
            <Label className="text-xs font-medium text-muted-foreground">Cron 表达式</Label>
            <Input
              className="h-8 font-mono text-xs"
              placeholder="0 9 * * *"
              value={data.cronExpression ?? ""}
              onChange={handleCronInputChange}
            />
          </div>
          <div className="flex flex-wrap gap-1">
            {CRON_PRESETS.map((preset) => (
              <Button
                key={preset.value}
                className="h-6 px-2 text-[10.5px]"
                size="sm"
                type="button"
                variant="outline"
                onClick={() => handleCronPresetClick(preset.value)}
              >
                {preset.label}
              </Button>
            ))}
          </div>
        </div>
      ) : null}

      <div className="space-y-1.5">
        <Label
          className="text-xs font-medium text-muted-foreground"
          htmlFor={fieldId(nodeId, "defaultPayload")}
        >
          默认输入 Payload（手动运行或无请求体时使用）
        </Label>
        <Textarea
          className="min-h-20 font-mono text-xs"
          id={fieldId(nodeId, "defaultPayload")}
          placeholder={payloadFormat === "json" ? '{"topic": "..."}' : "输入默认传入下游的文本内容"}
          value={data.defaultPayload ?? ""}
          onChange={handleDefaultPayloadChange}
        />
      </div>

      <div className="space-y-1.5">
        <Label
          className="text-xs font-medium text-muted-foreground"
          htmlFor={fieldId(nodeId, "description")}
        >
          说明
        </Label>
        <Textarea
          className="min-h-14 text-xs"
          id={fieldId(nodeId, "description")}
          placeholder="记录触发来源或业务用途"
          value={data.description ?? ""}
          onChange={handleDescriptionChange}
        />
      </div>
    </div>
  );
};
