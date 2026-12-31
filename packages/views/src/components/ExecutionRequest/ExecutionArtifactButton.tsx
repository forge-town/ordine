import { useState } from "react";
import { Download, Eye, Loader2 } from "lucide-react";
import { useTranslation } from "react-i18next";
import { useCreate } from "@refinedev/core";
import { ResultAsync } from "neverthrow";
import type { ExecutionArtifact } from "@repo/schemas";
import { Badge } from "@repo/ui/badge";
import { Button } from "@repo/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@repo/ui/dialog";
import { cn } from "@repo/ui/lib/utils";
import { usePlatform } from "../../platform";
import {
  displayArtifactMimeType,
  extractHtmlDocument,
  HtmlPreviewFrame,
  isHtmlArtifact,
  isMarkdownArtifact,
} from "../HtmlPreviewFrame";
import { MarkdownContent } from "../MarkdownContent";
import type { ExecutionCardSurface } from "./ExecutionRequestCard";

export interface ExecutionArtifactButtonProps {
  artifact: ExecutionArtifact;
  compact?: boolean;
  surface?: ExecutionCardSurface;
}

export const ExecutionArtifactButton = ({
  artifact,
  compact = false,
  surface = "default",
}: ExecutionArtifactButtonProps) => {
  const { t } = useTranslation();
  const platform = usePlatform();
  const [busy, setBusy] = useState(false);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [previewText, setPreviewText] = useState<string | null>(null);
  const [previewMode, setPreviewMode] = useState<"rendered" | "raw">("rendered");
  const [error, setError] = useState<string | null>(null);
  const { mutateAsync } = useCreate<{ id: string; name: string; blob: Blob }>({
    mutationOptions: { retry: false },
  });

  const htmlArtifact = isHtmlArtifact(artifact);
  const markdownArtifact = isMarkdownArtifact(artifact);
  const canPreview = htmlArtifact || markdownArtifact;
  const effectiveMimeType = displayArtifactMimeType(artifact);

  const fetchArtifactBlob = () =>
    ResultAsync.fromPromise(
      mutateAsync({
        dataProviderName: "execution",
        resource: "artifact-download",
        values: { id: artifact.artifactId },
      }),
      (cause) => (cause instanceof Error ? cause.message : t("executionUi.couldNotReadFile")),
    );

  const handleDownload = async () => {
    if (busy) return;
    setBusy(true);
    setError(null);
    const result = await fetchArtifactBlob();
    setBusy(false);
    if (result.isErr()) {
      setError(result.error);

      return;
    }
    const rawBlob = result.value.data.blob;
    const downloadBlob =
      htmlArtifact && rawBlob.type !== "text/html"
        ? new Blob([rawBlob], { type: "text/html;charset=utf-8" })
        : rawBlob;
    platform.downloadBlob(downloadBlob, result.value.data.name);
  };

  const handlePreview = async () => {
    if (previewBusy) return;
    if (previewText !== null) {
      setPreviewOpen(true);

      return;
    }
    setPreviewBusy(true);
    setError(null);
    const result = await fetchArtifactBlob();
    if (result.isErr()) {
      setPreviewBusy(false);
      setError(result.error);

      return;
    }
    const textResult = await ResultAsync.fromPromise(result.value.data.blob.text(), (cause) =>
      cause instanceof Error ? cause.message : t("executionUi.couldNotReadFile"),
    );
    setPreviewBusy(false);
    if (textResult.isErr()) {
      setError(textResult.error);

      return;
    }
    setPreviewText(textResult.value);
    setPreviewMode("rendered");
    setPreviewOpen(true);
  };

  const handlePreviewOpenChange = (open: boolean) => setPreviewOpen(open);
  const handleSelectPreviewMode = (mode: "rendered" | "raw") => setPreviewMode(mode);
  const extractedHtml = previewText ? (extractHtmlDocument(previewText) ?? previewText) : "";

  const previewDialog = canPreview ? (
    <Dialog open={previewOpen} onOpenChange={handlePreviewOpenChange}>
      <DialogContent className="flex h-[85vh] max-w-[calc(100vw-2rem)] flex-col gap-0 overflow-hidden p-0 sm:max-w-5xl">
        <DialogHeader className="flex-row items-center justify-between gap-3 border-b border-border/70 px-4 py-3 pr-12">
          <div className="flex min-w-0 items-center gap-2">
            <DialogTitle className="truncate text-sm font-semibold">{artifact.name}</DialogTitle>
            <Badge className="shrink-0 font-mono text-[10px]" variant="secondary">
              {effectiveMimeType}
            </Badge>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <div className="inline-flex items-center rounded-md border border-border/70 bg-background p-0.5">
              <Button
                unstyled
                className={cn(
                  "rounded px-2 py-0.5 text-[11px] font-medium transition-colors",
                  previewMode === "rendered"
                    ? "bg-surface-2 text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
                type="button"
                onClick={() => handleSelectPreviewMode("rendered")}
              >
                预览
              </Button>
              <Button
                unstyled
                className={cn(
                  "rounded px-2 py-0.5 text-[11px] font-medium transition-colors",
                  previewMode === "raw"
                    ? "bg-surface-2 text-foreground"
                    : "text-muted-foreground hover:text-foreground",
                )}
                type="button"
                onClick={() => handleSelectPreviewMode("raw")}
              >
                源码
              </Button>
            </div>
            <Button disabled={busy} size="sm" variant="outline" onClick={handleDownload}>
              <Download className="size-3.5" />
              {busy ? t("executionUi.verifying") : t("executionUi.download")}
            </Button>
          </div>
        </DialogHeader>
        <div className="min-h-0 flex-1 overflow-auto bg-background">
          {previewMode === "rendered" && htmlArtifact ? (
            <HtmlPreviewFrame
              className="h-full min-h-[520px]"
              html={extractedHtml}
              title={artifact.name}
            />
          ) : previewMode === "rendered" && markdownArtifact && previewText !== null ? (
            <div className="mx-auto max-w-3xl p-6">
              <MarkdownContent content={previewText} />
            </div>
          ) : (
            <pre className="h-full overflow-auto whitespace-pre-wrap break-words p-4 font-mono text-xs leading-relaxed text-foreground">
              {previewText ?? ""}
            </pre>
          )}
        </div>
      </DialogContent>
    </Dialog>
  ) : null;

  if (compact) {
    return (
      <>
        <div className="flex shrink-0 items-center gap-1.5">
          {canPreview ? (
            <Button
              className="h-7 gap-1 px-2 text-xs"
              disabled={previewBusy}
              size="sm"
              type="button"
              variant="outline"
              onClick={handlePreview}
            >
              {previewBusy ? (
                <Loader2 className="size-3 animate-spin" />
              ) : (
                <Eye className="size-3" />
              )}
              <span>预览</span>
            </Button>
          ) : null}
          <Button
            className="h-7 gap-1 px-2 text-xs"
            disabled={busy}
            size="sm"
            type="button"
            variant="outline"
            onClick={handleDownload}
          >
            <Download className="size-3" />
            <span>{busy ? t("executionUi.verifying") : t("executionUi.download")}</span>
          </Button>
        </div>
        {error ? (
          <p className="mt-1 text-[11px] text-destructive" role="alert">
            {error}
          </p>
        ) : null}
        {previewDialog}
      </>
    );
  }

  const actionButtonClass = cn("transition-colors", surface === "agent" && "rounded-[3px]");

  return (
    <div
      className={cn(
        "space-y-1.5 border p-2",
        surface === "agent"
          ? "rounded-[3px] border-border/80 bg-surface-2/55"
          : "rounded-lg border-border",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="min-w-0 break-all font-mono text-[11px]">{artifact.name}</span>
        <div className="flex shrink-0 items-center gap-1.5">
          {canPreview ? (
            <Button
              className={actionButtonClass}
              disabled={previewBusy}
              size="sm"
              type="button"
              variant="outline"
              onClick={handlePreview}
            >
              <Eye className="size-3.5" />
              预览
            </Button>
          ) : null}
          <Button
            className={actionButtonClass}
            disabled={busy}
            size="sm"
            type="button"
            variant="outline"
            onClick={handleDownload}
          >
            {busy ? t("executionUi.verifying") : t("executionUi.download")}
          </Button>
        </div>
      </div>
      <p className="break-all font-mono text-[10px] text-muted-foreground">
        {artifact.sizeBytes} bytes · SHA-256 {artifact.sha256}
      </p>
      {error && (
        <p className="text-destructive" role="alert">
          {error}
        </p>
      )}
      {previewDialog}
    </div>
  );
};
