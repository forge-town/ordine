import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import {
  OUTPUT_MODE_ENUM,
  type LocalPathOutputNodeData,
  type OutputHttpBodyMode,
  type OutputMode,
} from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger } from "@repo/ui/select";
import { Textarea } from "@repo/ui/textarea";
import { fieldId, outputModeLabelKeys } from "./nodePropertyLabels";

export interface OutputNodePropertiesFieldsProps {
  data: LocalPathOutputNodeData;
  nodeId: string;
  onUpdate: (patch: Partial<LocalPathOutputNodeData>) => void;
}

type OutputTargetKind = "http" | "artifact" | "local";

const TARGET_LABELS: Record<OutputTargetKind, string> = {
  http: "HTTP 接口输出（Webhook 推送）",
  artifact: "运行产物 / 响应流（界面预览与 API 返回）",
  local: "写入本地目录",
};

const BODY_MODE_LABELS: Record<OutputHttpBodyMode, string> = {
  json_envelope: "标准 JSON 信封（含 jobId / 元数据 / 内容）",
  raw_content: "原始内容直传（直接发送 HTML / JSON / 文本）",
};

export const OutputNodePropertiesFields = ({
  data,
  nodeId,
  onUpdate,
}: OutputNodePropertiesFieldsProps) => {
  const { t } = useTranslation();
  const [newHeaderKey, setNewHeaderKey] = useState("");
  const [newHeaderValue, setNewHeaderValue] = useState("");

  const targetKind: OutputTargetKind =
    data.storage === "http" ? "http" : data.storage === "artifact" ? "artifact" : "local";
  const httpMethod = data.httpMethod ?? "POST";
  const httpBodyMode = data.httpBodyMode ?? "json_envelope";
  const headers = data.httpHeaders ?? {};
  const headerEntries = Object.entries(headers);
  const currentWriteMode = data.outputMode ?? "overwrite";

  const handleTargetKindChange = (value: string | null) => {
    if (value === "http") {
      onUpdate({
        storage: "http",
        localPath: "",
        outputMode: undefined,
        httpMethod: data.httpMethod ?? "POST",
        httpBodyMode: data.httpBodyMode ?? "json_envelope",
        httpTimeoutMs: data.httpTimeoutMs ?? 15_000,
        failurePolicy: data.failurePolicy ?? "required",
      });
    } else if (value === "artifact") {
      onUpdate({
        storage: "artifact",
        localPath: "",
        outputMode: undefined,
      });
    } else if (value === "local") {
      onUpdate({
        storage: undefined,
      });
    }
  };

  const handleMethodChange = (value: string | null) => {
    if (value === "POST" || value === "PUT" || value === "PATCH") {
      onUpdate({ httpMethod: value });
    }
  };

  const handleBodyModeChange = (value: string | null) => {
    if (value === "json_envelope" || value === "raw_content") {
      onUpdate({ httpBodyMode: value });
    }
  };

  const handleFailurePolicyChange = (value: string | null) => {
    if (value === "required" || value === "best_effort") {
      onUpdate({ failurePolicy: value });
    }
  };

  const handleUrlChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate({ httpUrl: event.target.value });
  };

  const handleTimeoutChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = Number(event.target.value);
    if (Number.isFinite(parsed) && parsed >= 1000 && parsed <= 120_000) {
      onUpdate({ httpTimeoutMs: Math.trunc(parsed) });
    }
  };

  const handleAddHeader = () => {
    const key = newHeaderKey.trim();
    if (!key) return;
    onUpdate({ httpHeaders: { ...headers, [key]: newHeaderValue } });
    setNewHeaderKey("");
    setNewHeaderValue("");
  };

  const handleRemoveHeader = (key: string) => {
    const next = { ...headers };
    delete next[key];
    onUpdate({ httpHeaders: next });
  };

  const handleHeaderKeyInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setNewHeaderKey(event.target.value);
  };

  const handleHeaderValueInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setNewHeaderValue(event.target.value);
  };

  const handleLocalPathChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate({ localPath: event.target.value });
  };

  const handleOutputFileNameChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    onUpdate({ outputFileName: event.target.value });
  };

  const handleOutputModeChange = (value: string | null) => {
    if (value === "overwrite" || value === "error_if_exists" || value === "auto_rename") {
      onUpdate({ outputMode: value as OutputMode });
    }
  };

  const handleDescriptionChange = (event: React.ChangeEvent<HTMLTextAreaElement>) => {
    onUpdate({ description: event.target.value });
  };

  return (
    <div className="space-y-3">
      <div className="space-y-1.5">
        <Label
          className="text-xs font-medium text-muted-foreground"
          htmlFor={fieldId(nodeId, "outputTarget")}
        >
          输出去向
        </Label>
        <Select value={targetKind} onValueChange={handleTargetKindChange}>
          <SelectTrigger data-testid="output-target-kind" id={fieldId(nodeId, "outputTarget")}>
            <span className="truncate">{TARGET_LABELS[targetKind]}</span>
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="http">{TARGET_LABELS.http}</SelectItem>
            <SelectItem value="artifact">{TARGET_LABELS.artifact}</SelectItem>
            <SelectItem value="local">{TARGET_LABELS.local}</SelectItem>
          </SelectContent>
        </Select>
      </div>

      {targetKind === "http" ? (
        <div className="space-y-2.5 rounded-lg border border-border/70 bg-surface-2/40 p-2.5">
          <div className="grid grid-cols-[88px_minmax(0,1fr)] gap-2">
            <div className="space-y-1">
              <Label className="text-xs font-medium text-muted-foreground">方法</Label>
              <Select value={httpMethod} onValueChange={handleMethodChange}>
                <SelectTrigger className="h-8 text-xs">
                  <span>{httpMethod}</span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="POST">POST</SelectItem>
                  <SelectItem value="PUT">PUT</SelectItem>
                  <SelectItem value="PATCH">PATCH</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1">
              <Label
                className="text-xs font-medium text-muted-foreground"
                htmlFor={fieldId(nodeId, "httpUrl")}
              >
                目标 URL
              </Label>
              <Input
                className="h-8 font-mono text-xs"
                data-testid="output-http-url"
                id={fieldId(nodeId, "httpUrl")}
                placeholder="https://example.com/webhook"
                value={data.httpUrl ?? ""}
                onChange={handleUrlChange}
              />
            </div>
          </div>

          <div className="space-y-1">
            <Label className="text-xs font-medium text-muted-foreground">请求体格式</Label>
            <Select value={httpBodyMode} onValueChange={handleBodyModeChange}>
              <SelectTrigger className="h-8 text-xs">
                <span className="truncate">{BODY_MODE_LABELS[httpBodyMode]}</span>
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="json_envelope">{BODY_MODE_LABELS.json_envelope}</SelectItem>
                <SelectItem value="raw_content">{BODY_MODE_LABELS.raw_content}</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">自定义请求头</Label>
            {headerEntries.length > 0 ? (
              <div className="space-y-1">
                {headerEntries.map(([key, value]) => (
                  <div
                    key={key}
                    className="flex items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 text-[11px]"
                  >
                    <span className="truncate font-mono font-medium text-foreground">{key}</span>
                    <span className="text-muted-foreground">:</span>
                    <span className="min-w-0 flex-1 truncate font-mono text-muted-foreground">
                      {value}
                    </span>
                    <Button
                      aria-label={`移除 ${key}`}
                      className="size-5 shrink-0 text-muted-foreground hover:text-destructive"
                      size="icon-sm"
                      type="button"
                      variant="ghost"
                      onClick={() => handleRemoveHeader(key)}
                    >
                      <Trash2 className="size-3" />
                    </Button>
                  </div>
                ))}
              </div>
            ) : null}
            <div className="flex items-center gap-1">
              <Input
                className="h-7 flex-1 font-mono text-[11px]"
                placeholder="Header 名称"
                value={newHeaderKey}
                onChange={handleHeaderKeyInputChange}
              />
              <Input
                className="h-7 flex-1 font-mono text-[11px]"
                placeholder="值"
                value={newHeaderValue}
                onChange={handleHeaderValueInputChange}
              />
              <Button
                aria-label="添加 Header"
                className="size-7 shrink-0"
                disabled={!newHeaderKey.trim()}
                size="icon-sm"
                type="button"
                variant="outline"
                onClick={handleAddHeader}
              >
                <Plus className="size-3.5" />
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div className="space-y-1">
              <Label
                className="text-xs font-medium text-muted-foreground"
                htmlFor={fieldId(nodeId, "httpTimeoutMs")}
              >
                超时 (ms)
              </Label>
              <Input
                className="h-8 font-mono text-xs"
                id={fieldId(nodeId, "httpTimeoutMs")}
                max={120_000}
                min={1000}
                type="number"
                value={data.httpTimeoutMs ?? 15_000}
                onChange={handleTimeoutChange}
              />
            </div>
            <div className="space-y-1">
              <Label className="text-xs font-medium text-muted-foreground">失败策略</Label>
              <Select
                value={data.failurePolicy ?? "required"}
                onValueChange={handleFailurePolicyChange}
              >
                <SelectTrigger className="h-8 text-xs">
                  <span className="truncate">
                    {(data.failurePolicy ?? "required") === "best_effort"
                      ? "记录告警继续"
                      : "推送失败则失败"}
                  </span>
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="required">推送失败则失败</SelectItem>
                  <SelectItem value="best_effort">记录告警继续</SelectItem>
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>
      ) : targetKind === "artifact" ? (
        <div className="space-y-2">
          <div className="space-y-1.5">
            <Label
              className="text-xs font-medium text-muted-foreground"
              htmlFor={fieldId(nodeId, "outputFileName")}
            >
              {t("canvas.propertiesPanel.fields.outputFileName")}
            </Label>
            <Input
              className="font-mono text-xs"
              id={fieldId(nodeId, "outputFileName")}
              placeholder="output.md"
              value={data.outputFileName ?? ""}
              onChange={handleOutputFileNameChange}
            />
          </div>
          <p className="text-[11px] leading-relaxed text-muted-foreground">
            结果作为运行产物与响应流返回，无需配置本地目录。
          </p>
        </div>
      ) : (
        <div className="space-y-2.5">
          <div className="space-y-1.5">
            <Label
              className="text-xs font-medium text-muted-foreground"
              htmlFor={fieldId(nodeId, "localPath")}
            >
              {t("canvas.propertiesPanel.fields.localPath")}
            </Label>
            <Input
              className="font-mono text-xs"
              id={fieldId(nodeId, "localPath")}
              placeholder="/Users/you/Desktop/output"
              value={data.localPath}
              onChange={handleLocalPathChange}
            />
          </div>

          <div className="space-y-1.5">
            <Label
              className="text-xs font-medium text-muted-foreground"
              htmlFor={fieldId(nodeId, "outputFileName")}
            >
              {t("canvas.propertiesPanel.fields.outputFileName")}
            </Label>
            <Input
              className="font-mono text-xs"
              id={fieldId(nodeId, "outputFileName")}
              placeholder="output.md"
              value={data.outputFileName ?? ""}
              onChange={handleOutputFileNameChange}
            />
          </div>

          <div className="space-y-1.5">
            <Label className="text-xs font-medium text-muted-foreground">
              {t("canvas.propertiesPanel.fields.writeMode")}
            </Label>
            <Select value={currentWriteMode} onValueChange={handleOutputModeChange}>
              <SelectTrigger>
                <span className="truncate">{t(outputModeLabelKeys[currentWriteMode])}</span>
              </SelectTrigger>
              <SelectContent>
                {Object.values(OUTPUT_MODE_ENUM).map((mode) => (
                  <SelectItem key={mode} value={mode}>
                    {t(outputModeLabelKeys[mode])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        </div>
      )}

      <div className="space-y-1.5">
        <Label
          className="text-xs font-medium text-muted-foreground"
          htmlFor={fieldId(nodeId, "description")}
        >
          {t("canvas.propertiesPanel.fields.description")}
        </Label>
        <Textarea
          className="min-h-14 text-xs"
          id={fieldId(nodeId, "description")}
          placeholder="记录交付目标或下游消费系统"
          value={data.description ?? ""}
          onChange={handleDescriptionChange}
        />
      </div>
    </div>
  );
};
