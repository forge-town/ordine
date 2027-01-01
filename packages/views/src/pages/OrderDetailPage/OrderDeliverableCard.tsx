import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ResultAsync } from "neverthrow";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Code2,
  Copy,
  Eye,
  FileCode2,
  FileText,
  Globe,
  Loader2,
} from "lucide-react";
import type { OrderDeliverable, OrderDeliverableKind } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { HtmlPreviewFrame } from "../../components/HtmlPreviewFrame";
import { JsonOutputView } from "../../components/JsonOutputView";
import { MarkdownContent } from "../../components/MarkdownContent";
import { usePlatform } from "../../platform";
import { createOrdersClient } from "../OrdersPage/ordersClient";

export interface OrderDeliverableCardProps {
  deliverable: OrderDeliverable;
  orderId: string;
}

const formatBytes = (sizeBytes: number | undefined): string | null => {
  if (sizeBytes === undefined) return null;
  if (sizeBytes < 1024) return `${sizeBytes} B`;
  if (sizeBytes < 1024 * 1024) return `${(sizeBytes / 1024).toFixed(1)} KB`;

  return `${(sizeBytes / (1024 * 1024)).toFixed(1)} MB`;
};

const inferEffectiveKind = (name: string, kind: OrderDeliverableKind): OrderDeliverableKind => {
  if (kind !== "file") return kind;
  if (/\.html?$/iu.test(name)) return "html";
  if (/\.(?:md|markdown)$/iu.test(name)) return "markdown";
  if (/\.json$/iu.test(name)) return "json";

  return kind;
};

export const OrderDeliverableCard = ({ deliverable, orderId }: OrderDeliverableCardProps) => {
  const platform = usePlatform();
  const client = useMemo(() => createOrdersClient(platform), [platform]);
  const [expanded, setExpanded] = useState(false);
  const [viewMode, setViewMode] = useState<"preview" | "source">("preview");
  const [copied, setCopied] = useState(false);

  const needsFetch = expanded && deliverable.content === undefined;
  const contentQuery = useQuery({
    queryKey: ["order-deliverable-content", platform.apiBaseUrl, orderId, deliverable.id] as const,
    queryFn: () => client.getDeliverableContent(orderId, deliverable.id),
    enabled: needsFetch,
    retry: false,
    refetchOnWindowFocus: false,
  });

  const content = deliverable.content ?? contentQuery.data?.content ?? null;
  const effectiveKind = inferEffectiveKind(
    deliverable.name,
    contentQuery.data?.kind ?? deliverable.kind,
  );
  const supportsRichPreview = effectiveKind === "html" || effectiveKind === "markdown";
  const sizeLabel = formatBytes(deliverable.sizeBytes);
  const isHtml = effectiveKind === "html";

  const handleTogglePreview = () => {
    setExpanded((current) => !current);
  };

  const handleSelectPreviewMode = () => {
    setViewMode("preview");
  };

  const handleSelectSourceMode = () => {
    setViewMode("source");
  };

  const handleCopy = () => {
    const text = content ?? deliverable.path ?? deliverable.name;
    void ResultAsync.fromPromise(navigator.clipboard.writeText(text), () => null).then((res) => {
      if (res.isOk()) {
        setCopied(true);
        globalThis.setTimeout(() => setCopied(false), 1500);
      }
    });
  };

  return (
    <div
      className="overflow-hidden rounded-xl border border-border/80 bg-surface transition-colors hover:border-border-strong"
      data-testid={`order-deliverable-${deliverable.id}`}
    >
      <div className="flex items-center gap-2 px-3 py-2.5">
        <Button
          unstyled
          aria-expanded={expanded}
          className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 text-left"
          type="button"
          onClick={handleTogglePreview}
        >
          <span className="flex size-7 shrink-0 items-center justify-center rounded-lg border border-border/70 bg-surface-2/60">
            {isHtml ? (
              <Globe className="size-3.5 text-cobalt" />
            ) : effectiveKind === "json" ? (
              <FileCode2 className="size-3.5 text-muted-foreground" />
            ) : (
              <FileText className="size-3.5 text-muted-foreground" />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <p className="truncate font-mono text-xs font-medium text-foreground">
              {deliverable.name}
            </p>
            <p className="truncate text-[10px] text-muted-foreground">
              {effectiveKind.toUpperCase()}
              {sizeLabel ? ` · ${sizeLabel}` : ""}
            </p>
          </div>
        </Button>

        <div className="flex shrink-0 items-center gap-1.5">
          {expanded && supportsRichPreview ? (
            <div className="inline-flex items-center rounded-lg border border-border/70 bg-surface-2/70 p-0.5">
              <Button
                className="h-6 gap-1 rounded-md px-2 text-[11px]"
                size="xs"
                type="button"
                variant={viewMode === "preview" ? "secondary" : "ghost"}
                onClick={handleSelectPreviewMode}
              >
                <Eye className="size-3" />
                <span>预览</span>
              </Button>
              <Button
                className="h-6 gap-1 rounded-md px-2 text-[11px]"
                size="xs"
                type="button"
                variant={viewMode === "source" ? "secondary" : "ghost"}
                onClick={handleSelectSourceMode}
              >
                <Code2 className="size-3" />
                <span>源码</span>
              </Button>
            </div>
          ) : null}

          <Button
            className="h-7 gap-1 rounded-lg px-2 text-[11px]"
            data-testid={`order-deliverable-preview-toggle-${deliverable.id}`}
            size="xs"
            type="button"
            variant="outline"
            onClick={handleTogglePreview}
          >
            {expanded ? <ChevronDown className="size-3" /> : <Eye className="size-3" />}
            <span>{expanded ? "收起" : "预览"}</span>
          </Button>

          <Button
            aria-label="复制路径或内容"
            size="icon-xs"
            title="复制路径或内容"
            type="button"
            variant="ghost"
            onClick={handleCopy}
          >
            {copied ? (
              <Check className="size-3.5 text-emerald-600" />
            ) : (
              <Copy className="size-3.5 text-muted-foreground" />
            )}
          </Button>
        </div>
      </div>

      {expanded ? (
        <div
          className="border-t border-border/65 bg-surface-2/25"
          data-testid={`order-deliverable-preview-${deliverable.id}`}
        >
          {needsFetch && contentQuery.isPending ? (
            <div className="flex items-center justify-center gap-2 py-12 text-xs text-muted-foreground">
              <Loader2 className="size-4 animate-spin text-cobalt motion-reduce:animate-none" />
              <span>正在加载产物内容…</span>
            </div>
          ) : needsFetch && contentQuery.isError ? (
            <div className="flex flex-col items-center justify-center gap-1.5 px-4 py-8 text-center text-xs text-muted-foreground">
              <AlertCircle className="size-4 text-destructive" />
              <p className="font-medium text-foreground">无法在线预览该产物</p>
              <p className="max-w-md">
                {contentQuery.error instanceof Error
                  ? contentQuery.error.message
                  : "文件可能已被移动或超出预览大小限制。"}
              </p>
            </div>
          ) : content === null ? (
            <div className="px-4 py-8 text-center text-xs text-muted-foreground">
              该产物暂无可预览内容。
            </div>
          ) : isHtml && viewMode === "preview" ? (
            <HtmlPreviewFrame
              className="h-[520px] w-full bg-black"
              html={content}
              title={deliverable.name}
            />
          ) : effectiveKind === "markdown" && viewMode === "preview" ? (
            <div className="max-h-[520px] overflow-auto p-4">
              <MarkdownContent className="text-xs leading-6" content={content} />
            </div>
          ) : effectiveKind === "json" ? (
            <div className="p-3">
              <JsonOutputView compact maxHeightClassName="max-h-[480px]" value={content} />
            </div>
          ) : (
            <pre className="max-h-[520px] overflow-auto p-4 font-mono text-[11px] leading-5 whitespace-pre-wrap break-words text-foreground/90">
              {content}
            </pre>
          )}
        </div>
      ) : null}
    </div>
  );
};
