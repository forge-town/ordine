import { useMemo, useState } from "react";
import { useDataProvider } from "@refinedev/core";
import {
  CheckCircle2,
  Circle,
  Clock,
  FileUp,
  FolderOpen,
  Layers,
  Loader2,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { useStore } from "zustand";
import type {
  ExecutionJob,
  PipelineAppConfig,
  PipelineAppEntry,
  PipelineAppField,
} from "@repo/schemas";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@repo/ui/tabs";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";
import { Textarea } from "@repo/ui/textarea";
import { cn } from "@repo/ui/lib/utils";
import { ExecutionRequestCard } from "../../../components/ExecutionRequest/ExecutionRequestCard";
import { useCanvasPageStore } from "../_store";
import { extractAppWorkflowSteps } from "../utils/pipelineAppConfig";

export interface PackagedAppRunnerProps {
  config: PipelineAppConfig;
  onOpenConfigure: () => void;
}

const getFieldPlaceholder = (field: PipelineAppField) => {
  if (field.placeholder) return field.placeholder;
  if (field.kind === "file") return "填写本地文件路径或拖入文件名...";
  if (field.kind === "folder") return "填写本地目录路径...";

  return "请输入...";
};

export const PackagedAppRunner = ({
  config,
  onOpenConfigure: handleOpenConfigure,
}: PackagedAppRunnerProps) => {
  const store = useCanvasPageStore();
  const getDataProvider = useDataProvider();
  const nodes = useStore(store, (s) => s.nodes);
  const edges = useStore(store, (s) => s.edges);
  const isRunning = useStore(store, (s) => s.isRunning);
  const isTestRunning = useStore(store, (s) => s.isTestRunning);
  const nodeRunStatuses = useStore(store, (s) => s.nodeRunStatuses);
  const executionSubmission = useStore(store, (s) => s.executionSubmission);
  const activeJobId = useStore(store, (s) => s.activeJobId);
  const executionError = useStore(store, (s) => s.executionError);
  const updateNodeData = useStore(store, (s) => s.updateNodeData);
  const handleRunTest = useStore(store, (s) => s.handleRunTest);
  const handleReceiveExecutionReceipt = useStore(store, (s) => s.receiveExecutionReceipt);
  const handleReceiveExecutionJob = useStore(store, (s) => s.receiveExecutionJob);
  const setNodeRunStatuses = useStore(store, (s) => s.setNodeRunStatuses);

  const entries: PipelineAppEntry[] =
    config.entries.length > 0
      ? config.entries
      : [
          {
            id: "default",
            label: "默认入口",
            hint: "",
            actionLabel: config.actionLabel || "开始运行",
            fields: [],
          },
        ];

  const [selectedEntryId, setSelectedEntryId] = useState(entries[0]?.id ?? "default");
  const activeEntry = entries.find((entry) => entry.id === selectedEntryId) ?? entries[0]!;
  const [values, setValues] = useState<Record<string, string>>({});
  const [validationError, setValidationError] = useState<string | null>(null);
  const [revisionFeedback, setRevisionFeedback] = useState<Record<string, string>>({});
  const [confirmedGateIds, setConfirmedGateIds] = useState<string[]>([]);

  const steps = useMemo(
    () => extractAppWorkflowSteps(nodes, edges, config),
    [config, edges, nodes],
  );
  const gateCount = steps.filter((step) => step.isGate).length;
  const activeRequest = executionSubmission.request;

  const handleFieldValueChange = (fieldId: string, value: string) => {
    setValidationError(null);
    setValues((prev) => ({ ...prev, [fieldId]: value }));
  };

  const handleFilePick = (fieldId: string, files: FileList | null) => {
    const file = files?.[0];
    if (!file) return;
    handleFieldValueChange(fieldId, file.name);
  };

  const handleSelectEntry = (entryId: string) => {
    setSelectedEntryId(entryId);
    setValidationError(null);
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    const missingRequired = activeEntry.fields.find(
      (field) => field.required && !(values[field.id] ?? "").trim(),
    );
    if (missingRequired) {
      setValidationError(`请先填写「${missingRequired.label}」`);

      return;
    }

    setValidationError(null);
    setConfirmedGateIds([]);

    const unboundEntries: string[] = [];
    for (const field of activeEntry.fields) {
      const rawValue = (values[field.id] ?? "").trim();
      const targetNode = field.targetNodeId
        ? nodes.find((node) => node.id === field.targetNodeId)
        : undefined;
      if (targetNode?.data.nodeType === "file") {
        updateNodeData(targetNode.id, { filePath: rawValue });
      } else if (targetNode?.data.nodeType === "folder") {
        updateNodeData(targetNode.id, { folderPath: rawValue });
      } else if (targetNode?.data.nodeType === "prompt") {
        updateNodeData(targetNode.id, { prompt: rawValue });
      } else if (rawValue) {
        unboundEntries.push(`${field.label}: ${rawValue}`);
      }
    }
    if (unboundEntries.length > 0) {
      const marker = "[应用表单输入]";
      const promptNode = nodes.find((node) => node.data.nodeType === "prompt");
      if (promptNode && promptNode.data.nodeType === "prompt") {
        const basePrompt = (promptNode.data.prompt ?? "").split(marker)[0]?.trim() ?? "";
        updateNodeData(promptNode.id, {
          prompt: [basePrompt, `${marker}\n${unboundEntries.join("\n")}`]
            .filter(Boolean)
            .join("\n\n"),
        });
      }
    }

    if (nodes.length > 0) {
      await handleRunTest();
    }
  };

  const handleConfirmGate = (nodeId: string) => {
    setConfirmedGateIds((prev) => (prev.includes(nodeId) ? prev : [...prev, nodeId]));
    setNodeRunStatuses({ ...nodeRunStatuses, [nodeId]: "done" });
  };

  const handleRevisionFeedbackChange = (nodeId: string, value: string) => {
    setRevisionFeedback((prev) => ({ ...prev, [nodeId]: value }));
  };

  const handleReviseGate = async (nodeId: string) => {
    const feedback = (revisionFeedback[nodeId] ?? "").trim();
    if (feedback) {
      const targetNode = nodes.find((node) => node.id === nodeId);
      if (targetNode?.data.nodeType === "operation") {
        updateNodeData(nodeId, { notes: feedback });
      }
    }
    const targetJobId =
      activeJobId ??
      (executionSubmission.receipt?.state === "accepted"
        ? executionSubmission.receipt.jobId
        : null);
    const executionProvider = getDataProvider("execution");
    if (targetJobId && executionProvider?.custom) {
      const response = await executionProvider
        .custom<ExecutionJob>({
          url: "job-retry-step",
          method: "post",
          payload: { jobId: targetJobId, nodeId },
        })
        .catch(() => null);
      if (response?.data) {
        handleReceiveExecutionJob(response.data);

        return;
      }
    }
    setNodeRunStatuses({ ...nodeRunStatuses, [nodeId]: "queued" });
  };

  const handleEntryTabChange = (next: string | null) => {
    if (next) handleSelectEntry(String(next));
  };

  return (
    <div
      className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-6 py-6"
      data-testid="canvas-packaged-app-runner"
    >
      {/* Header summary */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
        <div className="min-w-0 flex-1 space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              {config.title || "未命名应用"}
            </h1>
            <Badge variant="outline">
              <Layers className="mr-1 size-3" />
              封装 {steps.length} 个技能步骤
            </Badge>
            {gateCount > 0 ? (
              <Badge variant="secondary">
                <ShieldCheck className="mr-1 size-3" />
                {gateCount} 道人工确认门
              </Badge>
            ) : null}
          </div>
          {config.summary ? (
            <p className="max-w-2xl text-xs leading-5 text-muted-foreground">{config.summary}</p>
          ) : null}
        </div>
        <Button size="sm" type="button" variant="outline" onClick={handleOpenConfigure}>
          编辑封装配置
        </Button>
      </div>

      {/* Main 2-column workspace: Form left, Steps & Gates right */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Input form */}
        <section className="rounded-xl border border-border bg-surface p-5 lg:col-span-7">
          {entries.length > 1 ? (
            <div className="mb-4 border-b border-border pb-3">
              <Tabs value={activeEntry.id} onValueChange={handleEntryTabChange}>
                <TabsList className="flex-wrap">
                  {entries.map((entry) => (
                    <TabsTrigger
                      key={entry.id}
                      data-testid={`packaged-app-entry-${entry.id}`}
                      value={entry.id}
                    >
                      {entry.label}
                    </TabsTrigger>
                  ))}
                </TabsList>
              </Tabs>
            </div>
          ) : null}

          {activeEntry.hint ? (
            <p className="mb-4 text-xs leading-5 text-muted-foreground">{activeEntry.hint}</p>
          ) : null}

          <form className="space-y-4" onSubmit={handleSubmit}>
            {activeEntry.fields.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border bg-surface-2/40 px-4 py-5 text-center text-xs text-muted-foreground">
                当前入口无需额外输入，点击下方按钮即可直接运行。
              </div>
            ) : (
              activeEntry.fields.map((field) => {
                const fieldValue = values[field.id] ?? "";

                return (
                  <div key={field.id} className="space-y-1.5">
                    <Label className="flex items-center gap-1 text-xs font-medium text-foreground">
                      <span>{field.label}</span>
                      {field.required ? <span className="text-destructive">*</span> : null}
                    </Label>

                    {field.kind === "long" ? (
                      <Textarea
                        className="min-h-24 resize-y text-xs"
                        placeholder={getFieldPlaceholder(field)}
                        value={fieldValue}
                        onChange={(e) => handleFieldValueChange(field.id, e.target.value)}
                      />
                    ) : field.kind === "choice" ? (
                      <Select
                        value={fieldValue}
                        onValueChange={(value) => handleFieldValueChange(field.id, value ?? "")}
                      >
                        <SelectTrigger className="h-9 text-xs">
                          <SelectValue placeholder="请选择..." />
                        </SelectTrigger>
                        <SelectContent>
                          {field.options.map((option) => (
                            <SelectItem key={option} value={option}>
                              {option}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : field.kind === "boolean" ? (
                      <div className="flex items-center gap-2">
                        <Button
                          aria-pressed={fieldValue === "yes"}
                          className="h-7 rounded-md px-2.5 text-xs"
                          size="sm"
                          type="button"
                          variant={fieldValue === "yes" ? "default" : "outline"}
                          onClick={() =>
                            handleFieldValueChange(field.id, fieldValue === "yes" ? "no" : "yes")
                          }
                        >
                          {fieldValue === "yes" ? "是" : "否"}
                        </Button>
                        {field.hint ? (
                          <span className="text-[11px] text-muted-foreground">{field.hint}</span>
                        ) : null}
                      </div>
                    ) : field.kind === "file" ? (
                      <div className="flex items-center gap-2">
                        <Input
                          className="h-9 flex-1 text-xs"
                          placeholder={getFieldPlaceholder(field)}
                          value={fieldValue}
                          onChange={(e) => handleFieldValueChange(field.id, e.target.value)}
                        />
                        <label className="inline-flex h-9 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-medium text-foreground transition-colors hover:bg-surface-2">
                          <FileUp className="size-3.5 text-muted-foreground" />
                          <span>选择文件</span>
                          <Input
                            accept={field.accept}
                            className="hidden"
                            type="file"
                            onChange={(e) => handleFilePick(field.id, e.target.files)}
                          />
                        </label>
                      </div>
                    ) : field.kind === "folder" ? (
                      <div className="flex items-center gap-2">
                        <FolderOpen className="size-4 shrink-0 text-muted-foreground" />
                        <Input
                          className="h-9 flex-1 font-mono text-xs"
                          placeholder={getFieldPlaceholder(field)}
                          value={fieldValue}
                          onChange={(e) => handleFieldValueChange(field.id, e.target.value)}
                        />
                      </div>
                    ) : (
                      <Input
                        className="h-9 text-xs"
                        placeholder={getFieldPlaceholder(field)}
                        value={fieldValue}
                        onChange={(e) => handleFieldValueChange(field.id, e.target.value)}
                      />
                    )}

                    {field.hint && field.kind !== "boolean" ? (
                      <p className="text-[11px] text-muted-foreground">{field.hint}</p>
                    ) : null}
                  </div>
                );
              })
            )}

            {validationError ? (
              <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                {validationError}
              </p>
            ) : null}

            {executionError ? (
              <p className="rounded-lg border border-destructive/30 bg-destructive/5 px-3 py-2 text-xs text-destructive">
                {executionError}
              </p>
            ) : null}

            <div className="flex items-center justify-between gap-3 pt-1">
              <span className="text-[11px] text-muted-foreground">
                {nodes.length > 0 ? "点击后按封装步骤依次执行" : "请先在画布中添加节点后再运行"}
              </span>
              <Button
                className="h-9 gap-1.5 rounded-lg px-4 text-xs font-medium"
                data-testid="packaged-app-run-button"
                disabled={nodes.length === 0 || isRunning || isTestRunning}
                type="submit"
              >
                {isRunning || isTestRunning ? (
                  <Loader2 className="size-3.5 animate-spin motion-reduce:animate-none" />
                ) : (
                  <Play className="size-3.5 fill-current" />
                )}
                <span>{activeEntry.actionLabel || config.actionLabel || "开始运行"}</span>
              </Button>
            </div>
          </form>

          {activeRequest ? (
            <div className="mt-5 border-t border-border pt-4">
              <ExecutionRequestCard
                requestId={activeRequest.requestId}
                onJob={handleReceiveExecutionJob}
                onReceipt={handleReceiveExecutionReceipt}
              />
            </div>
          ) : null}
        </section>

        {/* Right column: Packaged Steps & Review Gates */}
        <aside className="space-y-4 lg:col-span-5">
          <div className="rounded-xl border border-border bg-surface p-4">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-xs font-semibold text-foreground">执行步骤与确认门</h2>
              <span className="text-[11px] text-muted-foreground">共 {steps.length} 步</span>
            </div>

            {steps.length === 0 ? (
              <div className="rounded-lg border border-dashed border-border px-3 py-5 text-center text-xs text-muted-foreground">
                画布中还没有技能/操作节点，请切回「画布」添加并串联技能。
              </div>
            ) : (
              <ol className="space-y-2.5">
                {steps.map((step, index) => {
                  const status = nodeRunStatuses[step.nodeId] ?? "idle";
                  const isConfirmed = confirmedGateIds.includes(step.nodeId);
                  const isWaiting = status === "waitingForUser" && !isConfirmed;

                  return (
                    <li
                      key={step.nodeId}
                      className={cn(
                        "rounded-lg border p-3 transition-colors",
                        isWaiting
                          ? "border-amber-500/40 bg-amber-500/5"
                          : status === "done"
                            ? "border-emerald-500/30 bg-emerald-500/5"
                            : "border-border bg-background",
                      )}
                      data-testid={`packaged-app-step-${step.nodeId}`}
                    >
                      <div className="flex items-start gap-2.5">
                        <span className="mt-0.5 shrink-0 text-muted-foreground">
                          {status === "done" ? (
                            <CheckCircle2 className="size-4 text-emerald-600 dark:text-emerald-400" />
                          ) : status === "running" ? (
                            <Loader2 className="size-4 animate-spin text-foreground" />
                          ) : isWaiting ? (
                            <Clock className="size-4 text-amber-600 dark:text-amber-400" />
                          ) : (
                            <Circle className="size-4 text-muted-foreground/45" />
                          )}
                        </span>
                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-xs font-medium text-foreground">
                              {index + 1}. {step.label}
                            </span>
                            {step.isGate ? (
                              <span className="inline-flex items-center gap-0.5 rounded bg-amber-500/10 px-1.5 py-0.5 text-[10px] font-medium text-amber-700 dark:text-amber-300">
                                <ShieldCheck className="size-2.5" />
                                人工确认门
                              </span>
                            ) : null}
                          </div>

                          {step.gate ? (
                            <p className="text-[11px] leading-4 text-muted-foreground">
                              {step.gate.hint}
                            </p>
                          ) : null}

                          {isWaiting && step.gate ? (
                            <div className="mt-2 space-y-2 border-t border-border/70 pt-2">
                              {step.gate.allowRevision ? (
                                <Textarea
                                  className="min-h-14 resize-none text-xs"
                                  placeholder="如需调整，可填写修改意见后重跑本步..."
                                  value={revisionFeedback[step.nodeId] ?? ""}
                                  onChange={(e) =>
                                    handleRevisionFeedbackChange(step.nodeId, e.target.value)
                                  }
                                />
                              ) : null}
                              <div className="flex flex-wrap gap-2">
                                <Button
                                  className="h-7 gap-1 px-2.5 text-xs"
                                  size="sm"
                                  type="button"
                                  onClick={() => handleConfirmGate(step.nodeId)}
                                >
                                  <Sparkles className="size-3" />
                                  {step.gate.confirmLabel}
                                </Button>
                                {step.gate.allowRevision ? (
                                  <Button
                                    className="h-7 gap-1 px-2.5 text-xs"
                                    size="sm"
                                    type="button"
                                    variant="outline"
                                    onClick={() => handleReviseGate(step.nodeId)}
                                  >
                                    <RotateCcw className="size-3" />
                                    提出修改并重跑
                                  </Button>
                                ) : null}
                              </div>
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
};
