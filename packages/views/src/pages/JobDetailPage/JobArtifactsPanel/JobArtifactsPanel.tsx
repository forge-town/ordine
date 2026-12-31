import { useState } from "react";
import { Check, Copy, FileCode2, FileText, Package } from "lucide-react";
import type { ExecutionArtifact, ExecutionPortValues } from "@repo/schemas";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { Switch } from "@repo/ui/switch";
import { cn } from "@repo/ui/lib/utils";
import { CodeBlock } from "../../../components/CodeBlock";
import { ExecutionArtifactButton } from "../../../components/ExecutionRequest/ExecutionArtifactButton";
import {
  displayArtifactMimeType,
  extractHtmlDocument,
  HtmlPreviewFrame,
} from "../../../components/HtmlPreviewFrame";
import { JsonOutputView, parseJsonOutput } from "../../../components/JsonOutputView";
import { MarkdownContent } from "../../../components/MarkdownContent";
import { toastStore } from "../../../store/toastStore";
import { formatBytes } from "../jobDetailUtils";

export interface JobArtifactsPanelProps {
  artifacts: readonly ExecutionArtifact[];
  outputs?: ExecutionPortValues | null;
}

const extractTextOutputs = (outputs: ExecutionPortValues) => {
  const entries: Array<{ portId: string; text: string }> = [];
  for (const [portId, values] of Object.entries(outputs)) {
    for (const value of values) {
      if (value.kind === "text" && value.value.trim().length > 0) {
        entries.push({ portId, text: value.value });
      }
    }
  }

  return entries;
};

export const JobArtifactsPanel = ({ artifacts, outputs }: JobArtifactsPanelProps) => {
  const [copiedOutput, setCopiedOutput] = useState(false);
  const [outputView, setOutputView] = useState<"rendered" | "json">("rendered");
  const [jsonFormatted, setJsonFormatted] = useState(true);
  const outputEntries = outputs ? Object.entries(outputs) : [];
  const textOutputs = outputs ? extractTextOutputs(outputs) : [];
  const canRenderOutputs = textOutputs.length > 0;
  const effectiveOutputView = canRenderOutputs ? outputView : "json";

  const handleSelectOutputView = (mode: "rendered" | "json") => setOutputView(mode);
  const handleToggleJsonFormatted = (checked: boolean) => setJsonFormatted(checked);

  const handleCopyOutputs = () => {
    if (!outputs) return;
    void navigator.clipboard?.writeText(JSON.stringify(outputs, null, 2));
    setCopiedOutput(true);
    toastStore.getState().addToast({ type: "success", title: "已复制最终输出" });
    setTimeout(() => setCopiedOutput(false), 1500);
  };

  return (
    <div className="space-y-4">
      <section
        aria-label="生成产物"
        className="overflow-hidden rounded-xl border border-border bg-surface"
        data-testid="job-artifacts-panel"
      >
        <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
          <div className="flex items-center gap-2">
            <Package className="size-3.5 text-muted-foreground" />
            <h2 className="text-xs font-semibold text-foreground">生成产物</h2>
          </div>
          <span className="font-mono text-[11px] tabular-nums text-muted-foreground">
            {artifacts.length}
          </span>
        </div>

        <div className="p-3.5">
          {artifacts.length === 0 ? (
            <div className="rounded-lg border border-dashed border-border bg-surface-2/40 px-3 py-6 text-center text-xs text-muted-foreground">
              本次运行暂未生成文件产物
            </div>
          ) : (
            <ul className="space-y-2.5">
              {artifacts.map((artifact) => (
                <li
                  key={artifact.artifactId}
                  className="space-y-2 rounded-lg border border-border bg-background p-3"
                >
                  <div className="flex items-start gap-2.5">
                    <div className="flex size-8 shrink-0 items-center justify-center rounded-lg border border-border bg-surface-2 text-foreground">
                      <FileText className="size-4" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-semibold text-foreground">
                        {artifact.name}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5">
                        <Badge className="font-mono text-[10px]" variant="secondary">
                          {displayArtifactMimeType(artifact)}
                        </Badge>
                        <span className="font-mono text-[10.5px] tabular-nums text-muted-foreground">
                          {formatBytes(artifact.sizeBytes)}
                        </span>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2 border-t border-border/60 pt-2">
                    <span className="truncate font-mono text-[10px] text-muted-foreground">
                      sha256: {artifact.sha256.slice(0, 12)}
                    </span>
                    <ExecutionArtifactButton compact artifact={artifact} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {outputEntries.length > 0 ? (
        <section
          aria-label="最终输出"
          className="overflow-hidden rounded-xl border border-border bg-surface"
          data-testid="job-final-outputs"
        >
          <div className="flex items-center justify-between gap-2 border-b border-border/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <FileCode2 className="size-3.5 text-muted-foreground" />
              <h2 className="text-xs font-semibold text-foreground">最终输出</h2>
            </div>
            <div className="flex items-center gap-1.5">
              {effectiveOutputView === "json" ? (
                <label className="inline-flex cursor-pointer items-center gap-1.5 text-[10.5px] text-muted-foreground select-none hover:text-foreground">
                  <span>格式化</span>
                  <Switch
                    aria-label="格式化 JSON"
                    checked={jsonFormatted}
                    className="h-4 w-7 [&_[data-slot=switch-thumb]]:size-3"
                    data-testid="job-final-outputs-json-format"
                    onCheckedChange={handleToggleJsonFormatted}
                  />
                </label>
              ) : null}
              {canRenderOutputs ? (
                <div className="inline-flex items-center rounded-md border border-border/70 bg-background p-0.5">
                  <Button
                    unstyled
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[10.5px] font-medium transition-colors",
                      effectiveOutputView === "rendered"
                        ? "bg-surface-2 text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    type="button"
                    onClick={() => handleSelectOutputView("rendered")}
                  >
                    渲染
                  </Button>
                  <Button
                    unstyled
                    className={cn(
                      "rounded px-1.5 py-0.5 text-[10.5px] font-medium transition-colors",
                      effectiveOutputView === "json"
                        ? "bg-surface-2 text-foreground"
                        : "text-muted-foreground hover:text-foreground",
                    )}
                    type="button"
                    onClick={() => handleSelectOutputView("json")}
                  >
                    JSON
                  </Button>
                </div>
              ) : null}
              <Button
                className="h-6 gap-1 px-2 text-[11px]"
                size="sm"
                type="button"
                variant="ghost"
                onClick={handleCopyOutputs}
              >
                {copiedOutput ? (
                  <Check className="size-3 text-emerald-600" />
                ) : (
                  <Copy className="size-3" />
                )}
                <span>{copiedOutput ? "已复制" : "复制"}</span>
              </Button>
            </div>
          </div>
          {effectiveOutputView === "rendered" ? (
            <div className="max-h-96 space-y-3 overflow-auto bg-surface-2/20 p-3.5">
              {textOutputs.map((entry, index) => {
                const htmlDoc = extractHtmlDocument(entry.text);
                const parsedJson = htmlDoc ? null : parseJsonOutput(entry.text);

                return (
                  <div key={`${entry.portId}-${index}`} className="space-y-1">
                    {textOutputs.length > 1 ? (
                      <div className="font-mono text-[10px] text-muted-foreground">
                        {entry.portId}
                      </div>
                    ) : null}
                    {htmlDoc ? (
                      <div className="overflow-hidden rounded-lg border border-border">
                        <HtmlPreviewFrame className="h-72" html={htmlDoc} title={entry.portId} />
                      </div>
                    ) : parsedJson?.isJson ? (
                      <JsonOutputView compact maxHeightClassName="max-h-72" value={entry.text} />
                    ) : (
                      <MarkdownContent className="text-xs" content={entry.text} />
                    )}
                  </div>
                );
              })}
            </div>
          ) : jsonFormatted ? (
            <div className="p-3">
              <CodeBlock
                code={JSON.stringify(outputs, null, 2)}
                language="json"
                maxHeightClassName="max-h-80"
              />
            </div>
          ) : (
            <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-all bg-surface-2/30 p-3.5 font-mono text-[11.5px] leading-relaxed text-foreground">
              {JSON.stringify(outputs)}
            </pre>
          )}
        </section>
      ) : null}
    </div>
  );
};
