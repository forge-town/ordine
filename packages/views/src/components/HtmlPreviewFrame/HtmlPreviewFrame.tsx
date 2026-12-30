import { cn } from "@repo/ui/lib/utils";

const HTML_DOC_START_PATTERN = /<!doctype\s+html\b|<html(?=[\s>])/iu;
const HTML_DOC_BODY_SIGNAL_PATTERN = /<(?:head|body)\b|<\/html>/iu;
const HTML_DOC_END_PATTERN = /<\/html>\s*/giu;

export interface ParsedHtmlReply {
  epilogue: string;
  html: string;
  preamble: string;
}

export const parseHtmlReply = (text: string): ParsedHtmlReply | null => {
  const match = HTML_DOC_START_PATTERN.exec(text);
  if (!match || match.index === undefined) return null;

  const startIndex = match.index;
  const fromStart = text.slice(startIndex);
  if (!HTML_DOC_BODY_SIGNAL_PATTERN.test(fromStart)) return null;

  const endMatches = [...fromStart.matchAll(HTML_DOC_END_PATTERN)];
  const lastEnd = endMatches.at(-1);
  const endOffset =
    lastEnd && lastEnd.index !== undefined ? lastEnd.index + lastEnd[0].length : fromStart.length;

  const html = fromStart.slice(0, endOffset).trim();
  const preamble = text
    .slice(0, startIndex)
    .replace(/\r?\n?```(?:html|htm)?\s*$/iu, "")
    .trim();
  const epilogue = fromStart
    .slice(endOffset)
    .replace(/^\s*```\s*/u, "")
    .trim();

  return { html, preamble, epilogue };
};

export const extractHtmlDocument = (text: string): string | null =>
  parseHtmlReply(text)?.html ?? null;

export const isHtmlArtifact = (artifact: { name: string; mimeType: string }): boolean =>
  artifact.mimeType.toLowerCase() === "text/html" || /\.html?$/iu.test(artifact.name);

export const isMarkdownArtifact = (artifact: { name: string; mimeType: string }): boolean =>
  artifact.mimeType.toLowerCase() === "text/markdown" ||
  artifact.mimeType.toLowerCase() === "text/x-markdown" ||
  /\.(?:md|markdown)$/iu.test(artifact.name);

export const displayArtifactMimeType = (artifact: { name: string; mimeType: string }): string => {
  if (artifact.mimeType.toLowerCase() !== "text/plain") return artifact.mimeType;
  if (/\.html?$/iu.test(artifact.name)) return "text/html";
  if (/\.(?:md|markdown)$/iu.test(artifact.name)) return "text/markdown";
  if (/\.csv$/iu.test(artifact.name)) return "text/csv";

  return artifact.mimeType;
};

export interface HtmlPreviewFrameProps {
  className?: string;
  html: string;
  title: string;
}

export const HtmlPreviewFrame = ({ className, html, title }: HtmlPreviewFrameProps) => (
  <iframe
    className={cn("block w-full border-0 bg-white", className)}
    data-slot="html-preview-frame"
    referrerPolicy="no-referrer"
    sandbox="allow-scripts"
    srcDoc={html}
    title={title}
  />
);
