import { Plus, RefreshCw, Save, ShieldCheck, Trash2 } from "lucide-react";
import { useState } from "react";
import type {
  PipelineAppConfig,
  PipelineAppEntry,
  PipelineAppField,
  PipelineAppFieldKind,
  PipelineAppGate,
} from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";
import { Textarea } from "@repo/ui/textarea";
import type { PipelineNode } from "../_store/canvasSlice";

const FIELD_KIND_LABELS: Record<PipelineAppFieldKind, string> = {
  file: "文件上传",
  folder: "本地目录",
  text: "单行文本",
  long: "多行文本",
  choice: "单选",
  boolean: "开关（是/否）",
};

export interface PackagedAppConfiguratorProps {
  config: PipelineAppConfig;
  nodes: PipelineNode[];
  isSaving: boolean;
  onChange: (next: PipelineAppConfig) => void;
  onSyncFromCanvas: () => void;
  onSave: () => void;
}

export const PackagedAppConfigurator = ({
  config,
  nodes,
  isSaving,
  onChange: handleChange,
  onSyncFromCanvas: handleSyncFromCanvas,
  onSave: handleSave,
}: PackagedAppConfiguratorProps) => {
  const [activeEntryId, setActiveEntryId] = useState(config.entries[0]?.id ?? "default");
  const inputNodes = nodes.filter((node) =>
    ["file", "folder", "prompt"].includes(node.data.nodeType),
  );
  const entries = config.entries;
  const activeEntry = entries.find((entry) => entry.id === activeEntryId) ?? entries[0];

  const handleSelectEntryTab = (entryId: string) => setActiveEntryId(entryId);

  const handleUpdateEntry = (entryId: string, patch: Partial<PipelineAppEntry>) => {
    handleChange({
      ...config,
      entries: entries.map((entry) => (entry.id === entryId ? { ...entry, ...patch } : entry)),
    });
  };

  const handleAddEntry = () => {
    const nextId = `entry-${Date.now()}`;
    const nextEntry: PipelineAppEntry = {
      id: nextId,
      label: `入口 ${entries.length + 1}`,
      hint: "",
      actionLabel: config.actionLabel || "开始运行",
      fields: [],
    };
    handleChange({ ...config, entries: [...entries, nextEntry] });
    setActiveEntryId(nextId);
  };

  const handleRemoveEntry = (entryId: string) => {
    if (entries.length <= 1) return;
    const remaining = entries.filter((entry) => entry.id !== entryId);
    handleChange({ ...config, entries: remaining });
    if (activeEntryId === entryId) {
      setActiveEntryId(remaining[0]?.id ?? "default");
    }
  };

  const handleAddField = () => {
    if (!activeEntry) return;
    const nextField: PipelineAppField = {
      id: `field-${Date.now()}`,
      label: `字段 ${activeEntry.fields.length + 1}`,
      kind: "text",
      hint: "",
      required: false,
      options: [],
    };
    handleUpdateEntry(activeEntry.id, { fields: [...activeEntry.fields, nextField] });
  };

  const handleUpdateField = (fieldId: string, patch: Partial<PipelineAppField>) => {
    if (!activeEntry) return;
    handleUpdateEntry(activeEntry.id, {
      fields: activeEntry.fields.map((field) =>
        field.id === fieldId ? { ...field, ...patch } : field,
      ),
    });
  };

  const handleRemoveField = (fieldId: string) => {
    if (!activeEntry) return;
    handleUpdateEntry(activeEntry.id, {
      fields: activeEntry.fields.filter((field) => field.id !== fieldId),
    });
  };

  const handleUpdateGate = (nodeId: string, patch: Partial<PipelineAppGate>) => {
    handleChange({
      ...config,
      gates: config.gates.map((gate) => (gate.nodeId === nodeId ? { ...gate, ...patch } : gate)),
    });
  };

  return (
    <div
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-6"
      data-testid="canvas-packaged-app-configurator"
    >
      {/* Basic metadata */}
      <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">封装信息</h2>
            <p className="text-xs text-muted-foreground">
              对外展示的应用名称、说明与发布开关，开启后流水线卡片可直接「打开应用」。
            </p>
          </div>
          <div className="flex items-center gap-2">
            <Button
              className="h-8 gap-1.5 text-xs"
              size="sm"
              type="button"
              variant="outline"
              onClick={handleSyncFromCanvas}
            >
              <RefreshCw className="size-3.5" />
              从画布同步字段与确认门
            </Button>
            <Button
              className="h-8 gap-1.5 text-xs"
              data-testid="packaged-app-save-config"
              disabled={isSaving}
              size="sm"
              type="button"
              onClick={handleSave}
            >
              <Save className="size-3.5" />
              保存封装配置
            </Button>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <div className="space-y-1.5">
            <Label className="text-xs">应用名称</Label>
            <Input
              className="h-9 text-xs"
              placeholder="输入对外展示的应用名称"
              value={config.title}
              onChange={(e) => handleChange({ ...config, title: e.target.value })}
            />
          </div>
          <div className="space-y-1.5">
            <Label className="text-xs">应用状态</Label>
            <div className="flex h-9 items-center gap-2">
              <Button
                aria-pressed={config.enabled}
                className="h-8 px-3 text-xs"
                data-testid="packaged-app-enabled-toggle"
                size="sm"
                type="button"
                variant={config.enabled ? "default" : "outline"}
                onClick={() => handleChange({ ...config, enabled: !config.enabled })}
              >
                {config.enabled ? "已封装（列表可直达应用）" : "未发布（点击开启封装）"}
              </Button>
            </div>
          </div>
        </div>

        <div className="space-y-1.5">
          <Label className="text-xs">应用简介</Label>
          <Textarea
            className="min-h-16 resize-none text-xs"
            placeholder="一句话告诉使用者这个功能输入什么、产出什么..."
            value={config.summary}
            onChange={(e) => handleChange({ ...config, summary: e.target.value })}
          />
        </div>
      </section>

      {/* Multi-entry forms */}
      <section className="space-y-4 rounded-xl border border-border bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-semibold text-foreground">使用入口与表单字段</h2>
            <p className="text-xs text-muted-foreground">
              可配置单个或多个输入入口标签，把表单字段绑定到画布输入节点。
            </p>
          </div>
          <Button size="sm" type="button" variant="outline" onClick={handleAddEntry}>
            <Plus className="mr-1 size-3.5" />
            新增入口
          </Button>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 border-b border-border pb-3">
          {entries.map((entry) => (
            <div key={entry.id} className="inline-flex items-center gap-0.5">
              <Button
                className="h-7 rounded-lg px-2.5 text-xs"
                size="sm"
                type="button"
                variant={entry.id === activeEntry?.id ? "default" : "outline"}
                onClick={() => handleSelectEntryTab(entry.id)}
              >
                {entry.label}
              </Button>
              {entries.length > 1 ? (
                <Button
                  aria-label={`删除入口 ${entry.label}`}
                  className="size-7 text-muted-foreground hover:text-destructive"
                  size="icon"
                  type="button"
                  variant="ghost"
                  onClick={() => handleRemoveEntry(entry.id)}
                >
                  <Trash2 className="size-3" />
                </Button>
              ) : null}
            </div>
          ))}
        </div>

        {activeEntry ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <div className="space-y-1.5">
                <Label className="text-xs">入口名称</Label>
                <Input
                  className="h-8 text-xs"
                  value={activeEntry.label}
                  onChange={(e) => handleUpdateEntry(activeEntry.id, { label: e.target.value })}
                />
              </div>
              <div className="space-y-1.5">
                <Label className="text-xs">提交按钮文案</Label>
                <Input
                  className="h-8 text-xs"
                  value={activeEntry.actionLabel}
                  onChange={(e) =>
                    handleUpdateEntry(activeEntry.id, { actionLabel: e.target.value })
                  }
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <Label className="text-xs">填写说明</Label>
              <Input
                className="h-8 text-xs"
                placeholder="简短说明当前入口需要提交什么材料"
                value={activeEntry.hint}
                onChange={(e) => handleUpdateEntry(activeEntry.id, { hint: e.target.value })}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-foreground">
                  表单字段（{activeEntry.fields.length}）
                </span>
                <Button size="sm" type="button" variant="outline" onClick={handleAddField}>
                  <Plus className="mr-1 size-3" />
                  添加字段
                </Button>
              </div>

              {activeEntry.fields.map((field) => (
                <div
                  key={field.id}
                  className="space-y-2.5 rounded-lg border border-border bg-background p-3"
                >
                  <div className="grid grid-cols-1 gap-2.5 md:grid-cols-12">
                    <div className="md:col-span-4">
                      <Input
                        aria-label="字段标题"
                        className="h-8 text-xs"
                        placeholder="字段标题"
                        value={field.label}
                        onChange={(e) => handleUpdateField(field.id, { label: e.target.value })}
                      />
                    </div>
                    <div className="md:col-span-3">
                      <Select
                        value={field.kind}
                        onValueChange={(value) =>
                          handleUpdateField(field.id, {
                            kind: (value as PipelineAppFieldKind) ?? "text",
                          })
                        }
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue>{FIELD_KIND_LABELS[field.kind]}</SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {(Object.keys(FIELD_KIND_LABELS) as PipelineAppFieldKind[]).map(
                            (kind) => (
                              <SelectItem key={kind} value={kind}>
                                {FIELD_KIND_LABELS[kind]}
                              </SelectItem>
                            ),
                          )}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="md:col-span-3">
                      <Select
                        value={field.targetNodeId ?? "__none__"}
                        onValueChange={(value) =>
                          handleUpdateField(field.id, {
                            targetNodeId: !value || value === "__none__" ? undefined : value,
                          })
                        }
                      >
                        <SelectTrigger className="h-8 text-xs">
                          <SelectValue placeholder="绑定画布节点" />
                        </SelectTrigger>
                        <SelectContent>
                          <SelectItem value="__none__">不绑定节点</SelectItem>
                          {inputNodes.map((node) => (
                            <SelectItem key={node.id} value={node.id}>
                              {node.data.label || node.id}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="flex items-center justify-end gap-1 md:col-span-2">
                      <Button
                        aria-pressed={field.required}
                        className="h-8 px-2 text-[11px]"
                        size="sm"
                        type="button"
                        variant={field.required ? "secondary" : "ghost"}
                        onClick={() => handleUpdateField(field.id, { required: !field.required })}
                      >
                        {field.required ? "必填" : "选填"}
                      </Button>
                      <Button
                        aria-label={`删除字段 ${field.label}`}
                        className="size-8 text-muted-foreground hover:text-destructive"
                        size="icon"
                        type="button"
                        variant="ghost"
                        onClick={() => handleRemoveField(field.id)}
                      >
                        <Trash2 className="size-3.5" />
                      </Button>
                    </div>
                  </div>
                  <Input
                    aria-label="字段提示"
                    className="h-8 text-xs"
                    placeholder="填写提示说明（选填）"
                    value={field.hint}
                    onChange={(e) => handleUpdateField(field.id, { hint: e.target.value })}
                  />
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* Review Gates */}
      <section className="space-y-3 rounded-xl border border-border bg-surface p-5">
        <div className="flex items-center gap-2">
          <ShieldCheck className="size-4 text-amber-600 dark:text-amber-400" />
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              人工确认门（{config.gates.length}）
            </h2>
            <p className="text-xs text-muted-foreground">
              在画布中给技能/操作节点开启「人工确认门」后，可在这里配置暂停时的审阅提示与确认按钮文案。
            </p>
          </div>
        </div>

        {config.gates.length === 0 ? (
          <div className="rounded-lg border border-dashed border-border px-4 py-4 text-xs text-muted-foreground">
            暂无开启人工确认门的节点。切回「画布」，点选任意技能节点的「配置（⚙️）」即可开启。
          </div>
        ) : (
          <div className="space-y-3">
            {config.gates.map((gate) => (
              <div
                key={gate.nodeId}
                className="space-y-2.5 rounded-lg border border-border bg-background p-3.5"
              >
                <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                  <div className="space-y-1">
                    <Label className="text-xs">确认门标题</Label>
                    <Input
                      className="h-8 text-xs"
                      value={gate.title}
                      onChange={(e) => handleUpdateGate(gate.nodeId, { title: e.target.value })}
                    />
                  </div>
                  <div className="space-y-1">
                    <Label className="text-xs">确认按钮文案</Label>
                    <Input
                      className="h-8 text-xs"
                      value={gate.confirmLabel}
                      onChange={(e) =>
                        handleUpdateGate(gate.nodeId, { confirmLabel: e.target.value })
                      }
                    />
                  </div>
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">审阅说明</Label>
                  <Textarea
                    className="min-h-14 resize-none text-xs"
                    value={gate.hint}
                    onChange={(e) => handleUpdateGate(gate.nodeId, { hint: e.target.value })}
                  />
                </div>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
};
