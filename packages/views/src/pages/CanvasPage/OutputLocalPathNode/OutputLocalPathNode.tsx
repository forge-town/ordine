import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AlertTriangle, FileOutput, FolderOpen, HardDrive, Send } from "lucide-react";
import { OUTPUT_MODE_ENUM, type OutputMode, type LocalPathOutputNodeData } from "@repo/schemas";
import { useStore } from "zustand";
import { useShallow } from "zustand/shallow";
import { useCanvasPageStore, selectNodeRunState, selectNodePortCounts } from "../_store";
import { formatShortPath, formatShortUrl, NodeCard, useNodeCardActions } from "../NodeCard";
import { FolderBrowserDialog } from "../../../components/FolderBrowserDialog/FolderBrowserDialog";
import { Button } from "@repo/ui/button";
import { Input } from "@repo/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@repo/ui/select";
import { Textarea } from "@repo/ui/textarea";

export interface OutputLocalPathNodeProps {
  id: string;
  data: LocalPathOutputNodeData;
  selected?: boolean;
}

const handleStopPropagation = (e: React.SyntheticEvent) => e.stopPropagation();

const MODE_LABEL_KEYS: Record<OutputMode, string> = {
  overwrite: "nodes.outputLocalPathNode.modeOverwrite",
  error_if_exists: "nodes.outputLocalPathNode.modeErrorIfExists",
  auto_rename: "nodes.outputLocalPathNode.modeAutoRename",
};

export const OutputLocalPathNode = ({ id, data, selected }: OutputLocalPathNodeProps) => {
  const { t } = useTranslation();
  const store = useCanvasPageStore();
  const nodeCardActions = useNodeCardActions(id);
  const {
    runStatus,
    dimmed,
    nodeCardMode,
    handleOutputLocalPathLabelChange: applyOutputLocalPathLabelChange,
    handleOutputLocalPathChange: applyOutputLocalPathChange,
    handleOutputLocalPathInputChange: applyOutputLocalPathInputChange,
    handleOutputLocalPathFileNameInputChange: applyOutputLocalPathFileNameInputChange,
    handleOutputLocalPathModeChange: applyOutputLocalPathModeChange,
    handleOutputLocalPathDescriptionInputChange: applyOutputLocalPathDescriptionInputChange,
    leftActivePortCount,
    leftActivePortMask,
    leftConnectedPortCount,
    leftConnectedPortMask,
    leftPortCount,
    rightActivePortCount,
    rightActivePortMask,
    rightConnectedPortCount,
    rightConnectedPortMask,
    rightPortCount,
  } = useStore(
    store,
    useShallow((s) => ({
      ...selectNodeRunState(id)(s),
      nodeCardMode: s.nodeCardMode,
      handleOutputLocalPathLabelChange: s.handleOutputLocalPathLabelChange,
      handleOutputLocalPathChange: s.handleOutputLocalPathChange,
      handleOutputLocalPathInputChange: s.handleOutputLocalPathInputChange,
      handleOutputLocalPathFileNameInputChange: s.handleOutputLocalPathFileNameInputChange,
      handleOutputLocalPathModeChange: s.handleOutputLocalPathModeChange,
      handleOutputLocalPathDescriptionInputChange: s.handleOutputLocalPathDescriptionInputChange,
      ...selectNodePortCounts(id)(s),
    })),
  );
  const [browserOpen, setBrowserOpen] = useState(false);

  const handleFolderButtonClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    setBrowserOpen(true);
  };

  const handleLabelChange = applyOutputLocalPathLabelChange.bind(null, id);

  const handleFolderSelect = applyOutputLocalPathChange.bind(null, id);

  const handleLocalPathInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    applyOutputLocalPathInputChange(id, e.target.value);
  };

  const handleFileNameInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    applyOutputLocalPathFileNameInputChange(id, e.target.value);
  };

  const handleOutputModeChange = (value: OutputMode | null) => {
    if (!value) return;

    applyOutputLocalPathModeChange(id, value);
  };

  const handleDescriptionInputChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    applyOutputLocalPathDescriptionInputChange(id, e.target.value);
  };

  const handleHttpUrlChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    store.getState().updateNodeData(id, { httpUrl: e.target.value });
  };

  const handleBrowserOpenChange = (open: boolean) => {
    setBrowserOpen(open);
  };

  const currentMode = data.outputMode ?? "overwrite";
  const isHttp = data.storage === "http";
  const isArtifact = data.storage === "artifact";
  const targetValue = isHttp ? "http" : isArtifact ? "artifact" : "local";
  const httpMethod = data.httpMethod ?? "POST";
  const shortUrl = formatShortUrl(data.httpUrl) || "未配置目标 URL";

  const handleStorageChange = (value: string | null) => {
    if (value === "http") {
      store.getState().updateNodeData(id, {
        storage: "http",
        localPath: "",
        outputMode: undefined,
        httpMethod: data.httpMethod ?? "POST",
        httpBodyMode: data.httpBodyMode ?? "json_envelope",
        httpTimeoutMs: data.httpTimeoutMs ?? 15_000,
        failurePolicy: data.failurePolicy ?? "required",
      });
    } else if (value === "artifact") {
      store
        .getState()
        .updateNodeData(id, { storage: "artifact", localPath: "", outputMode: undefined });
    } else if (value === "local") {
      store.getState().updateNodeData(id, { storage: undefined });
    }
  };

  const outputPrimaryLabel =
    data.outputFileName?.trim() || formatShortPath(data.localPath) || t("executionUi.runArtifact");
  const outputScopeBadge = isArtifact
    ? t("executionUi.runArtifact")
    : formatShortPath(data.localPath, 1);

  const summary = isHttp ? (
    <div
      className="flex items-center gap-1.5 rounded-lg bg-surface-2/75 px-2 py-1"
      title={data.httpUrl || undefined}
    >
      <span className="shrink-0 rounded bg-indigo-500/12 px-1.5 py-0.5 font-mono text-[9.5px] font-semibold leading-none text-indigo-700 dark:text-indigo-400">
        {httpMethod}
      </span>
      <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted-foreground">
        {shortUrl}
      </span>
    </div>
  ) : (
    <div
      className="flex items-center justify-between gap-1.5 rounded-lg bg-surface-2/75 px-2 py-1"
      title={data.outputFileName || data.localPath || undefined}
    >
      <span className="min-w-0 flex-1 truncate font-mono text-[10px] text-muted-foreground">
        {outputPrimaryLabel}
      </span>
      {outputScopeBadge && outputScopeBadge !== outputPrimaryLabel ? (
        <span className="shrink-0 rounded bg-teal-500/12 px-1.5 py-0.5 text-[9.5px] font-medium leading-none text-teal-700 dark:text-teal-300">
          {outputScopeBadge}
        </span>
      ) : null}
    </div>
  );

  const NodeIcon = isHttp ? Send : isArtifact ? FileOutput : HardDrive;

  return (
    <div className="group relative w-fit overflow-visible">
      <NodeCard
        leftHandle
        rightHandle
        actions={nodeCardActions}
        bodyClassName="space-y-2"
        compact={nodeCardMode === "compact"}
        description={
          isHttp
            ? "HTTP 接口输出"
            : isArtifact
              ? "运行产物 / 响应流"
              : t("nodes.outputLocalPathNode.description")
        }
        detail={
          isHttp
            ? `${httpMethod} ${shortUrl}`
            : isArtifact
              ? t("executionUi.runArtifact")
              : (data.outputMode ?? t("canvas.nodeTypes.output-local-path.label"))
        }
        dimmed={dimmed}
        icon={NodeIcon}
        label={data.label}
        leftActivePortCount={leftActivePortCount}
        leftActivePortMask={leftActivePortMask}
        leftConnectedPortCount={leftConnectedPortCount}
        leftConnectedPortMask={leftConnectedPortMask}
        leftHandleCount={leftPortCount}
        leftPortIds={["input"]}
        rightActivePortCount={rightActivePortCount}
        rightActivePortMask={rightActivePortMask}
        rightConnectedPortCount={rightConnectedPortCount}
        rightConnectedPortMask={rightConnectedPortMask}
        rightHandleCount={rightPortCount}
        rightPortIds={[isHttp ? "result" : "file"]}
        runStatus={runStatus}
        selected={selected}
        summary={summary}
        theme={isHttp ? "indigo" : "teal"}
        variant="resource"
        onLabelChange={handleLabelChange}
      >
        <Select value={targetValue} onValueChange={handleStorageChange}>
          <SelectTrigger
            aria-label={t("executionUi.fileStorage")}
            className="nodrag nopan h-7 text-xs"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="http">HTTP 接口输出</SelectItem>
            <SelectItem value="artifact">{t("executionUi.saveAsARunArtifact")}</SelectItem>
            <SelectItem value="local">{t("executionUi.originalDirectorySettings")}</SelectItem>
          </SelectContent>
        </Select>

        {isHttp ? (
          <div className="flex items-center gap-1.5 rounded-md bg-surface-2 px-1.5 py-1 ring-1 ring-border">
            <span className="shrink-0 font-mono text-[9.5px] font-semibold text-indigo-600 dark:text-indigo-400">
              {httpMethod}
            </span>
            <Input
              className="nodrag nopan h-auto min-w-0 flex-1 truncate border-none bg-transparent p-0 font-mono text-[9.5px] text-muted-foreground shadow-none focus:text-foreground focus:outline-none"
              placeholder="https://example.com/webhook"
              value={data.httpUrl ?? ""}
              onChange={handleHttpUrlChange}
              onClick={handleStopPropagation}
              onKeyDown={handleStopPropagation}
              onMouseDown={handleStopPropagation}
            />
          </div>
        ) : null}

        {isArtifact ? (
          <p className="text-[10px] text-muted-foreground">
            {t("executionUi.downloadFilesFromTheResultsPanelWhen")}
          </p>
        ) : null}

        {!isHttp && !isArtifact ? (
          <div className="flex items-center gap-1 rounded-md bg-surface-2 px-1.5 py-1 ring-1 ring-border">
            <span className="shrink-0 text-[10px] font-medium text-muted-foreground">
              {t("nodes.outputLocalPathNode.pathLabel")}
            </span>
            <Input
              className="nodrag nopan h-auto min-w-0 flex-1 truncate border-none bg-transparent p-0 font-mono text-[9.5px] text-muted-foreground shadow-none focus:text-foreground focus:outline-none"
              placeholder="/Users/you/Desktop/output"
              value={data.localPath}
              onChange={handleLocalPathInputChange}
              onClick={handleStopPropagation}
              onKeyDown={handleStopPropagation}
              onMouseDown={handleStopPropagation}
            />
            <Button
              className="nodrag nopan h-auto shrink-0 rounded p-0.5 text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              title={t("nodes.outputLocalPathNode.browseFolder")}
              type="button"
              variant="ghost"
              onClick={handleFolderButtonClick}
              onMouseDown={handleStopPropagation}
            >
              <FolderOpen className="h-3.5 w-3.5" />
            </Button>
          </div>
        ) : null}

        {isHttp ? null : (
          <div className="flex items-center gap-1 rounded-md bg-surface-2 px-1.5 py-1 ring-1 ring-border">
            <span className="shrink-0 text-[10px] font-medium text-muted-foreground">
              {t("nodes.outputLocalPathNode.filenameLabel")}
            </span>
            <Input
              className="nodrag nopan h-auto min-w-0 flex-1 truncate border-none bg-transparent p-0 font-mono text-[9.5px] text-muted-foreground shadow-none focus:text-foreground focus:outline-none"
              placeholder="output.md"
              value={data.outputFileName ?? ""}
              onChange={handleFileNameInputChange}
              onClick={handleStopPropagation}
              onKeyDown={handleStopPropagation}
              onMouseDown={handleStopPropagation}
            />
          </div>
        )}

        {!isHttp && !isArtifact ? (
          <div className="flex items-center gap-1 rounded-md bg-surface-2 px-1.5 py-1 ring-1 ring-border">
            <span className="shrink-0 text-[10px] font-medium text-muted-foreground">
              {t("nodes.outputLocalPathNode.writeModeLabel")}
            </span>
            <Select value={currentMode} onValueChange={handleOutputModeChange}>
              <SelectTrigger
                className="nodrag nopan h-6 min-w-0 flex-1 border-none bg-transparent px-0 py-0 font-mono text-[9.5px] text-muted-foreground shadow-none focus:text-foreground focus:ring-0"
                onClick={handleStopPropagation}
                onMouseDown={handleStopPropagation}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {Object.values(OUTPUT_MODE_ENUM).map((mode) => (
                  <SelectItem key={mode} value={mode}>
                    {t(MODE_LABEL_KEYS[mode])}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
        ) : null}

        {!isHttp && !isArtifact && currentMode === "error_if_exists" ? (
          <div className="flex items-center gap-1 rounded-md border border-amber-500/20 bg-amber-500/10 px-2 py-1 text-[10px] text-amber-700 dark:text-amber-300">
            <AlertTriangle className="h-3 w-3 shrink-0" />
            <span>{t("nodes.outputLocalPathNode.errorIfExistsWarning")}</span>
          </div>
        ) : null}

        <Textarea
          className="nodrag nopan min-h-0 w-full resize-none rounded border-none bg-transparent p-0 px-1 text-[11px] text-muted-foreground shadow-none focus:bg-surface-2 focus:outline-none focus:ring-1 focus:ring-border-strong"
          placeholder={t("nodes.outputLocalPathNode.descriptionPlaceholder")}
          rows={2}
          value={data.description ?? ""}
          onChange={handleDescriptionInputChange}
          onMouseDown={handleStopPropagation}
        />
      </NodeCard>

      <FolderBrowserDialog
        open={browserOpen}
        onOpenChange={handleBrowserOpenChange}
        onSelect={handleFolderSelect}
      />
    </div>
  );
};
