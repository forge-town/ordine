import { Bot, Settings2, X } from "lucide-react";
import {
  OUTPUT_MODE_ENUM,
  DISCLOSURE_MODE_ENUM,
  getLocalAgentRuntimeId,
  type OutputMode,
  type DisclosureMode,
} from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Label } from "@repo/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/select";
import { CanvasOperationPropertiesForm } from "./CanvasOperationPropertiesForm";
import { EndNodePropertiesFields } from "./EndNodePropertiesFields";
import { ExcludedPathsField } from "./ExcludedPathsField";
import { StartNodePropertiesFields } from "./StartNodePropertiesFields";
import { outputModeLabelKeys, disclosureModeLabelKeys, fieldId } from "./nodePropertyLabels";
import { useNodeProperties } from "./useNodeProperties";
import { GitHubSourceFields } from "./GitHubSourceFields";
import { getRuntimeDisplayMeta } from "../../AgentsPage/AgentFormDialog/runtimeDisplayMeta";
import { RuntimeIcon } from "../../RuntimesPage/RuntimeIcon";

export const CanvasNodePropertiesPanel = () => {
  const nodeProperties = useNodeProperties();
  if (!nodeProperties) return null;
  const {
    t,
    selectedNode,
    handleOperationRuntimeChange,
    handleOperationAgentChange,
    handleOperationMaxLoopChange,
    handleNodeAddExcludedPath,
    handleNodeRemoveExcludedPath,
    handleClosePropertiesPanel,
    handleSaveAndClose,
    saveHandleRef,
    isSavingPanel,
    handlePanelClick,
    runtimes,
    agents,
    data,
    handleUpdateNodeData,
    handleLabelChange,
    handleOperationUpdated,
    renderTextField,
    renderTextareaField,
    renderIntegerField,
  } = nodeProperties;

  return (
    <aside
      className="absolute inset-y-0 right-0 z-30 flex w-[340px] max-w-full flex-col overflow-hidden border-l border-border bg-surface"
      data-testid="canvas-v2-node-config"
      onClick={handlePanelClick}
    >
      <div className="flex h-full min-h-0 flex-col" data-testid="canvas-properties-panel">
        <div className="flex items-center gap-2.5 border-b border-border/70 px-4 py-3">
          <div className="flex size-8 items-center justify-center rounded-lg bg-surface-2">
            <Settings2 className="size-4 text-muted-foreground" />
          </div>
          <div className="min-w-0 flex-1">
            <Input
              unstyled
              className="-mx-1 w-full truncate rounded-md bg-transparent px-1 text-sm font-semibold hover:bg-surface-2 focus:bg-surface-2 focus:outline-none focus:ring-1 focus:ring-border-strong"
              data-testid="node-config-label"
              value={String(data.label ?? "")}
              onChange={(event) => handleLabelChange(event.target.value)}
            />
            <div className="px-1 text-[10.5px] text-muted-foreground">
              {selectedNode.type} ·{" "}
              {t("workspace.canvas.nodeConfig.editable", { defaultValue: "Editable" })}
            </div>
          </div>
          <Button
            aria-label={t("workspace.canvas.nodeConfig.close", { defaultValue: "Close" })}
            data-testid="node-config-close"
            size="icon"
            variant="ghost"
            onClick={handleClosePropertiesPanel}
          >
            <X className="size-4" />
          </Button>
        </div>

        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
          {renderTextField({
            field: "label",
            label: t("canvas.propertiesPanel.fields.label"),
            value: String(data.label ?? ""),
            onChangeValue: handleLabelChange,
          })}

          {data.nodeType === "start" && (
            <StartNodePropertiesFields
              data={data}
              nodeId={selectedNode.id}
              onUpdate={handleUpdateNodeData}
            />
          )}

          {data.nodeType === "end" && (
            <EndNodePropertiesFields
              data={data}
              nodeId={selectedNode.id}
              onUpdate={handleUpdateNodeData}
            />
          )}

          {data.nodeType === "file" && (
            <>
              {renderTextField({
                field: "filePath",
                label: t("canvas.propertiesPanel.fields.filePath"),
                placeholder: t("canvas.propertiesPanel.placeholders.filePath"),
                value: data.filePath,
              })}
              {renderTextField({
                field: "language",
                label: t("canvas.propertiesPanel.fields.language"),
                placeholder: t("canvas.propertiesPanel.placeholders.language"),
                value: data.language ?? "",
              })}
              {renderTextareaField({
                field: "description",
                label: t("canvas.propertiesPanel.fields.description"),
                value: data.description ?? "",
              })}
            </>
          )}

          {data.nodeType === "folder" && (
            <>
              {renderTextField({
                field: "folderPath",
                label: t("canvas.propertiesPanel.fields.folderPath"),
                placeholder: t("canvas.propertiesPanel.placeholders.folderPath"),
                value: data.folderPath,
              })}
              <div className="space-y-1.5">
                <Label className="text-xs font-medium text-muted-foreground">
                  {t("canvas.propertiesPanel.fields.disclosureMode")}
                </Label>
                <Select
                  value={data.disclosureMode ?? DISCLOSURE_MODE_ENUM.TREE}
                  onValueChange={(value) =>
                    handleUpdateNodeData({ disclosureMode: value as DisclosureMode })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.values(DISCLOSURE_MODE_ENUM) as DisclosureMode[]).map((mode) => (
                      <SelectItem key={mode} value={mode}>
                        {t(disclosureModeLabelKeys[mode])}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label
                  className="text-xs font-medium text-muted-foreground"
                  htmlFor={fieldId(selectedNode.id, "includedExtensions")}
                >
                  {t("canvas.propertiesPanel.fields.includedExtensions")}
                </Label>
                <Input
                  className="h-8 text-sm"
                  id={fieldId(selectedNode.id, "includedExtensions")}
                  placeholder="ts,tsx,js,jsx"
                  value={(data.includedExtensions ?? []).join(",")}
                  onChange={(e) =>
                    handleUpdateNodeData({
                      includedExtensions: e.target.value
                        .split(",")
                        .map((s) => s.trim())
                        .filter(Boolean),
                    })
                  }
                />
              </div>
              <ExcludedPathsField
                excludedPaths={data.excludedPaths}
                nodeId={selectedNode.id}
                onAdd={handleNodeAddExcludedPath}
                onRemove={handleNodeRemoveExcludedPath}
              />
              {renderTextareaField({
                field: "description",
                label: t("canvas.propertiesPanel.fields.description"),
                value: data.description ?? "",
              })}
            </>
          )}

          <GitHubSourceFields nodeProperties={nodeProperties} />

          {data.nodeType === "prompt" && (
            <>
              {renderTextareaField({
                field: "prompt",
                label: t("canvas.propertiesPanel.fields.prompt"),
                value: data.prompt,
              })}
              {renderTextareaField({
                field: "description",
                label: t("canvas.propertiesPanel.fields.description"),
                value: data.description ?? "",
              })}
            </>
          )}

          {data.nodeType === "operation" && (
            <>
              <div className="space-y-1.5">
                <Label htmlFor={fieldId(selectedNode.id, "runtimeConfigId")}>
                  {t("executionUi.runtime")}
                </Label>
                {(() => {
                  const selectedAgent = data.agentId
                    ? (agents.find((agent) => agent.id === data.agentId) ?? null)
                    : null;
                  const hasMissingAgent = Boolean(data.agentId && !selectedAgent);
                  const hasLegacyRuntime = Boolean(!data.agentId && data.agentRuntime);
                  const activeRuntimeId =
                    data.executionOverrides?.runtimeConfigId ??
                    (data.agentId || hasLegacyRuntime ? "" : (runtimes[0]?.id ?? ""));
                  const activeRuntime = runtimes.find((runtime) => runtime.id === activeRuntimeId);
                  const selectValue = data.agentId
                    ? `agent:${data.agentId}`
                    : hasLegacyRuntime
                      ? "__legacy__"
                      : activeRuntimeId
                        ? `runtime:${activeRuntimeId}`
                        : "";
                  const handleExecutorChange = (value: string | null) => {
                    if (!value) return;
                    if (value.startsWith("agent:")) {
                      const agentId = value.slice("agent:".length);
                      const agent = agents.find((item) => item.id === agentId);
                      const defaultRuntimeConfigId = agent?.defaultRuntime
                        ? getLocalAgentRuntimeId(agent.defaultRuntime)
                        : null;
                      handleOperationAgentChange(selectedNode.id, agentId, defaultRuntimeConfigId);

                      return;
                    }
                    if (value.startsWith("runtime:")) {
                      handleOperationRuntimeChange(selectedNode.id, value.slice("runtime:".length));

                      return;
                    }
                    handleOperationRuntimeChange(selectedNode.id, value);
                  };

                  return (
                    <>
                      <Select value={selectValue} onValueChange={handleExecutorChange}>
                        <SelectTrigger id={fieldId(selectedNode.id, "runtimeConfigId")}>
                          {selectedAgent ? (
                            <span className="flex min-w-0 items-center gap-1.5">
                              <Bot className="size-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
                              <span className="truncate font-medium">{selectedAgent.name}</span>
                              {selectedAgent.defaultRuntime ? (
                                <span className="inline-flex shrink-0 items-center gap-1 rounded bg-surface-2 px-1.5 py-0.5 text-[10px] text-muted-foreground">
                                  <RuntimeIcon
                                    ariaHidden
                                    className="size-3 shrink-0"
                                    type={selectedAgent.defaultRuntime}
                                  />
                                  <span>
                                    {getRuntimeDisplayMeta(selectedAgent.defaultRuntime).label}
                                  </span>
                                </span>
                              ) : null}
                            </span>
                          ) : hasMissingAgent ? (
                            <span className="truncate text-muted-foreground">
                              {data.agentId}（智能体未找到）
                            </span>
                          ) : hasLegacyRuntime ? (
                            <span className="truncate text-muted-foreground">
                              {t("executionUi.selectARuntimeToReplaceTheLegacy")}
                            </span>
                          ) : activeRuntime ? (
                            <span className="flex min-w-0 items-center gap-1.5">
                              <RuntimeIcon
                                ariaHidden
                                className="size-3.5 shrink-0"
                                type={activeRuntime.runtime}
                              />
                              <span className="truncate">{activeRuntime.name}</span>
                            </span>
                          ) : (
                            <span className="truncate text-muted-foreground">
                              {activeRuntimeId || "请选择运行时或智能体"}
                            </span>
                          )}
                        </SelectTrigger>
                        <SelectContent>
                          {agents.length > 0 || hasMissingAgent ? (
                            <>
                              <SelectGroup>
                                <SelectLabel>智能体</SelectLabel>
                                {hasMissingAgent && data.agentId ? (
                                  <SelectItem disabled value={`agent:${data.agentId}`}>
                                    {data.agentId}（智能体未找到）
                                  </SelectItem>
                                ) : null}
                                {agents.map((agent) => (
                                  <SelectItem key={agent.id} value={`agent:${agent.id}`}>
                                    <span className="flex min-w-0 items-center gap-1.5">
                                      <Bot className="size-3.5 shrink-0 text-violet-600 dark:text-violet-400" />
                                      <span className="truncate">{agent.name}</span>
                                      {agent.defaultRuntime ? (
                                        <span className="ml-auto inline-flex shrink-0 items-center gap-1 text-[10px] text-muted-foreground">
                                          <RuntimeIcon
                                            ariaHidden
                                            className="size-3 shrink-0"
                                            type={agent.defaultRuntime}
                                          />
                                          <span>
                                            {getRuntimeDisplayMeta(agent.defaultRuntime).label}
                                          </span>
                                        </span>
                                      ) : null}
                                    </span>
                                  </SelectItem>
                                ))}
                              </SelectGroup>
                              <SelectSeparator />
                            </>
                          ) : null}
                          <SelectGroup>
                            <SelectLabel>原版运行时</SelectLabel>
                            {hasLegacyRuntime && (
                              <SelectItem disabled value="__legacy__">
                                {t("executionUi.selectARuntimeToReplaceTheLegacy")}
                              </SelectItem>
                            )}
                            {!data.agentId &&
                              !hasLegacyRuntime &&
                              activeRuntimeId &&
                              !activeRuntime && (
                                <SelectItem disabled value={`runtime:${activeRuntimeId}`}>
                                  {activeRuntimeId}
                                  {t("executionUi.notFound")}
                                </SelectItem>
                              )}
                            {runtimes.map((runtime) => (
                              <SelectItem key={runtime.id} value={`runtime:${runtime.id}`}>
                                <span className="flex items-center gap-1.5">
                                  <RuntimeIcon
                                    ariaHidden
                                    className="size-3.5 shrink-0"
                                    type={runtime.runtime}
                                  />
                                  <span>{runtime.name}</span>
                                </span>
                              </SelectItem>
                            ))}
                          </SelectGroup>
                        </SelectContent>
                      </Select>

                      {selectedAgent ? (
                        <div
                          className="space-y-1 rounded-lg border border-border/70 bg-surface-2/45 px-2.5 py-2 text-[11px]"
                          data-testid="node-selected-agent-summary"
                        >
                          <div className="flex items-center justify-between gap-2 text-muted-foreground">
                            <span>基于运行时</span>
                            <span className="inline-flex items-center gap-1 font-medium text-foreground">
                              {selectedAgent.defaultRuntime ? (
                                <>
                                  <RuntimeIcon
                                    ariaHidden
                                    className="size-3 shrink-0"
                                    type={selectedAgent.defaultRuntime}
                                  />
                                  <span>
                                    {getRuntimeDisplayMeta(selectedAgent.defaultRuntime).label}
                                  </span>
                                </>
                              ) : (
                                <span>跟随默认运行时</span>
                              )}
                            </span>
                          </div>
                          {selectedAgent.systemPrompt?.trim() ? (
                            <p className="line-clamp-2 font-mono text-[10.5px] leading-relaxed text-muted-foreground">
                              {selectedAgent.systemPrompt.trim()}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </>
                  );
                })()}
              </div>

              <div className="space-y-2 rounded-lg border border-border/70 bg-surface-2/40 p-2.5">
                <div className="space-y-1.5">
                  <Label
                    className="text-xs font-medium text-muted-foreground"
                    htmlFor={fieldId(selectedNode.id, "failurePolicy")}
                  >
                    门禁策略（不符合预期时）
                  </Label>
                  <Select
                    value={data.failurePolicy ?? "required"}
                    onValueChange={(value) =>
                      handleUpdateNodeData({
                        failurePolicy: value as "required" | "best_effort",
                      })
                    }
                  >
                    <SelectTrigger
                      data-testid="node-config-failure-policy"
                      id={fieldId(selectedNode.id, "failurePolicy")}
                    >
                      <span className="truncate">
                        {(data.failurePolicy ?? "required") === "best_effort"
                          ? "继续推进（记录告警不阻断）"
                          : "阻断推进（默认 · 严格门禁）"}
                      </span>
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="required">阻断推进（默认 · 严格门禁）</SelectItem>
                      <SelectItem value="best_effort">继续推进（记录告警不阻断）</SelectItem>
                    </SelectContent>
                  </Select>
                </div>

                {renderTextareaField({
                  field: "gateCriteria",
                  label: "预期门禁要求（可选）",
                  placeholder:
                    "例如：必须输出完整分析结论；若缺少必要文件或未能完成，则视为未通过门禁",
                  value: data.gateCriteria ?? "",
                })}
              </div>

              {renderIntegerField({
                field: "maxLoopCount",
                label: t("canvas.propertiesPanel.fields.maxLoopCount"),
                max: 20,
                min: 1,
                value: data.maxLoopCount ?? 3,
                handleValueChange: (value) => handleOperationMaxLoopChange(selectedNode.id, value),
              })}
              {renderTextareaField({
                field: "loopConditionPrompt",
                label: t("canvas.propertiesPanel.fields.loopCondition"),
                value: data.loopConditionPrompt ?? "",
              })}

              <div className="border-t pt-4">
                <p className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  {t("canvas.propertiesPanel.operationDefinition")}
                </p>
                <CanvasOperationPropertiesForm
                  operationId={data.operationId}
                  saveHandleRef={saveHandleRef}
                  onOperationUpdated={handleOperationUpdated}
                />
              </div>
            </>
          )}

          {data.nodeType === "output-project-path" && (
            <>
              {renderTextField({
                field: "projectId",
                label: t("canvas.propertiesPanel.fields.projectId"),
                value: data.projectId ?? "",
              })}
              {renderTextField({
                field: "path",
                label: t("canvas.propertiesPanel.fields.outputPath"),
                value: data.path,
              })}
              {renderTextareaField({
                field: "description",
                label: t("canvas.propertiesPanel.fields.description"),
                value: data.description ?? "",
              })}
            </>
          )}

          {data.nodeType === "output-local-path" && (
            <>
              {renderTextField({
                field: "localPath",
                label: t("canvas.propertiesPanel.fields.localPath"),
                value: data.localPath,
              })}
              {renderTextField({
                field: "outputFileName",
                label: t("canvas.propertiesPanel.fields.outputFileName"),
                value: data.outputFileName ?? "",
              })}
              <div className="space-y-1.5">
                <Label>{t("canvas.propertiesPanel.fields.writeMode")}</Label>
                <Select
                  value={data.outputMode ?? "overwrite"}
                  onValueChange={(value) =>
                    handleUpdateNodeData({ outputMode: value as OutputMode })
                  }
                >
                  <SelectTrigger>
                    <SelectValue />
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
              {renderTextareaField({
                field: "description",
                label: t("canvas.propertiesPanel.fields.description"),
                value: data.description ?? "",
              })}
            </>
          )}

          {data.nodeType === "compound" &&
            renderTextareaField({
              field: "description",
              label: t("canvas.propertiesPanel.fields.description"),
              value: data.description ?? "",
            })}
        </div>

        <div className="flex items-center gap-2 border-t border-border/70 px-4 py-3">
          <Button
            className="flex-1"
            data-testid="node-config-done"
            disabled={isSavingPanel}
            onClick={handleSaveAndClose}
          >
            {isSavingPanel ? t("common.saving") : t("common.save")}
          </Button>
        </div>
      </div>
    </aside>
  );
};
