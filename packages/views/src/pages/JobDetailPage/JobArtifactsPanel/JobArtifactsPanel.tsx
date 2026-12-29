import { useState } from "react";
import { Check, Copy, FileCode2, FileText, Package } from "lucide-react";
import type { ExecutionArtifact, ExecutionPortValues } from "@repo/schemas";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { ExecutionArtifactButton } from "../../../components/ExecutionRequest/ExecutionArtifactButton";
import { toastStore } from "../../../store/toastStore";
import { formatBytes } from "../jobDetailUtils";

export interface JobArtifactsPanelProps {
  artifacts: readonly ExecutionArtifact[];
  outputs?: ExecutionPortValues | null;
}

export const JobArtifactsPanel = ({ artifacts, outputs }: JobArtifactsPanelProps) => {
  const [copiedOutput, setCopiedOutput] = useState(false);
  const outputEntries = outputs ? Object.entries(outputs) : [];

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
                          {artifact.mimeType}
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
                    <ExecutionArtifactButton artifact={artifact} />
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
          <div className="flex items-center justify-between border-b border-border/70 px-4 py-3">
            <div className="flex items-center gap-2">
              <FileCode2 className="size-3.5 text-muted-foreground" />
              <h2 className="text-xs font-semibold text-foreground">最终输出</h2>
            </div>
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
          <pre className="max-h-72 overflow-auto whitespace-pre-wrap break-words bg-surface-2/30 p-3.5 font-mono text-[11.5px] leading-relaxed text-foreground">
            {JSON.stringify(outputs, null, 2)}
          </pre>
        </section>
      ) : null}
    </div>
  );
};
