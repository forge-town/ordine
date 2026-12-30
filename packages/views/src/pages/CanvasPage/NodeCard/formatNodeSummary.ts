import { Result } from "neverthrow";

export const formatShortPath = (rawPath: string | undefined | null, maxSegments = 2): string => {
  const trimmed = rawPath?.trim();
  if (!trimmed) return "";

  const normalized = trimmed.replaceAll("\\", "/").replace(/\/+$/, "");
  if (!normalized) return trimmed;

  const segments = normalized.split("/").filter(Boolean);
  if (segments.length <= maxSegments) {
    return normalized;
  }

  return `…/${segments.slice(-maxSegments).join("/")}`;
};

export const formatShortUrl = (rawUrl: string | undefined | null): string => {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return "";

  const parsed = Result.fromThrowable(
    () => new URL(trimmed),
    () => null,
  )();
  if (parsed.isErr() || !parsed.value) return trimmed;

  return `${parsed.value.host}${parsed.value.pathname === "/" ? "" : parsed.value.pathname}`;
};
