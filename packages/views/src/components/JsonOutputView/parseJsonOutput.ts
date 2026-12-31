import { Result } from "neverthrow";

export type ParsedJsonOutput =
  | {
      isJson: true;
      raw: string;
      formatted: string;
    }
  | {
      isJson: false;
      raw: string;
      formatted: null;
    };

const safeJsonParse = Result.fromThrowable(
  (text: string): unknown => JSON.parse(text),
  () => null,
);

const stripJsonCodeFence = (text: string): string => {
  const trimmed = text.trim();
  const fenced = /^```(?:json|jsonc)?\s*\n([\s\S]*?)\n```$/iu.exec(trimmed);

  return fenced?.[1]?.trim() ?? trimmed;
};

export const parseJsonOutput = (value: unknown): ParsedJsonOutput => {
  if (value === undefined || value === null) {
    return { isJson: false, raw: "", formatted: null };
  }

  if (typeof value === "object") {
    const raw = JSON.stringify(value);
    const formatted = JSON.stringify(value, null, 2);

    return { isJson: true, raw, formatted };
  }

  const rawText = typeof value === "string" ? value : String(value);
  const candidate = stripJsonCodeFence(rawText);
  if (!candidate.startsWith("{") && !candidate.startsWith("[")) {
    return { isJson: false, raw: rawText, formatted: null };
  }

  const parsed = safeJsonParse(candidate);
  if (parsed.isErr() || typeof parsed.value !== "object" || parsed.value === null) {
    return { isJson: false, raw: rawText, formatted: null };
  }

  return {
    isJson: true,
    raw: rawText,
    formatted: JSON.stringify(parsed.value, null, 2),
  };
};
