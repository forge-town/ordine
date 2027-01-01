import type { LiveTurnSegment } from "../../components/GlobalAgentControl/agentControlStore";

export type OrderActionCategory = "file" | "command" | "read" | "tool";

export interface ExtractedAgentAction {
  category: OrderActionCategory;
  id: string;
  index: number;
  input?: unknown;
  output?: unknown;
  rawName: string;
  status: "running" | "completed" | "failed";
  target: string;
  verbLabel: string;
}

const HOME_PATH_PATTERN = /\/(?:Users|home)\/[^/\s"'`]+/gu;
const MAX_TARGET_LENGTH = 140;

const normalizeToolName = (name: string): string =>
  name
    .replace(/^mcp__ordine_control__/u, "")
    .replace(/^mcp__.+?__/u, "")
    .replace(/^ordine_/u, "ordine.")
    .trim();

const shortenHomePath = (value: string): string => value.replaceAll(HOME_PATH_PATTERN, "~");

const truncateLine = (value: string, maxLength = MAX_TARGET_LENGTH): string => {
  const compact = value.replaceAll(/\s+/gu, " ").trim();
  if (compact.length <= maxLength) return compact;

  return `${compact.slice(0, maxLength - 1)}…`;
};

const pickFirstCommandLine = (script: string): string => {
  const lines = script
    .split(/\r?\n/u)
    .map((line) => line.trim())
    .filter((line) => line.length > 0 && !line.startsWith("#"));
  const first = lines[0] ?? script.trim();
  const suffix = lines.length > 1 ? ` (+${lines.length - 1} 行)` : "";

  return truncateLine(shortenHomePath(first), MAX_TARGET_LENGTH - suffix.length) + suffix;
};

const asRecord = (value: unknown): Record<string, unknown> | null => {
  if (typeof value === "object" && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>;
  }
  if (typeof value === "string") {
    const trimmed = value.trim();
    if (trimmed.startsWith("{") && trimmed.endsWith("}")) {
      return null;
    }
  }

  return null;
};

const pickStringField = (
  record: Record<string, unknown>,
  keys: readonly string[],
): string | null => {
  for (const key of keys) {
    const value = record[key];
    if (typeof value === "string" && value.trim().length > 0) {
      return value.trim();
    }
  }

  return null;
};

export const classifyToolAction = (
  rawName: string,
): { category: OrderActionCategory; verbLabel: string } => {
  const normalized = normalizeToolName(rawName);
  const lower = normalized.toLowerCase();

  if (
    lower === "write" ||
    lower === "write_file" ||
    lower === "create_file" ||
    lower === "write_to_file" ||
    lower === "save_file"
  ) {
    return { category: "file", verbLabel: "写入" };
  }
  if (
    lower === "edit" ||
    lower === "edit_file" ||
    lower === "multi_edit" ||
    lower === "multiedit" ||
    lower === "str_replace" ||
    lower === "str_replace_editor" ||
    lower === "apply_patch" ||
    lower === "patch" ||
    lower === "replace_file_content" ||
    lower === "notebookedit"
  ) {
    return { category: "file", verbLabel: "修改" };
  }
  if (lower === "delete" || lower === "delete_file" || lower === "remove_file") {
    return { category: "file", verbLabel: "删除" };
  }
  if (
    lower === "bash" ||
    lower === "shell" ||
    lower === "shell_command" ||
    lower === "exec" ||
    lower === "exec_command" ||
    lower === "run_command" ||
    lower === "run_shell_command" ||
    lower === "terminal"
  ) {
    return { category: "command", verbLabel: "命令" };
  }
  if (
    lower === "read" ||
    lower === "read_file" ||
    lower === "view" ||
    lower === "view_file" ||
    lower === "cat" ||
    lower === "ls" ||
    lower === "list_dir" ||
    lower === "list_files"
  ) {
    return { category: "read", verbLabel: "读取" };
  }
  if (
    lower === "grep" ||
    lower === "rg" ||
    lower === "ripgrep" ||
    lower === "glob" ||
    lower === "find" ||
    lower === "find_files" ||
    lower === "search" ||
    lower === "grep_search"
  ) {
    return { category: "read", verbLabel: "检索" };
  }
  if (
    lower === "web_search" ||
    lower === "websearch" ||
    lower === "web_fetch" ||
    lower === "webfetch" ||
    lower === "fetch" ||
    lower === "fetch_url"
  ) {
    return { category: "tool", verbLabel: "网页" };
  }

  return { category: "tool", verbLabel: normalized || "工具" };
};

export const summarizeActionTarget = (rawName: string, input: unknown): string => {
  const { category } = classifyToolAction(rawName);
  const record = asRecord(input);

  if (!record) {
    if (typeof input === "string" && input.trim().length > 0) {
      return category === "command"
        ? pickFirstCommandLine(input)
        : truncateLine(shortenHomePath(input));
    }

    return normalizeToolName(rawName);
  }

  if (category === "command") {
    const command = pickStringField(record, [
      "command",
      "cmd",
      "script",
      "commandLine",
      "CommandLine",
      "input",
    ]);
    const description = pickStringField(record, ["description", "toolSummary"]);
    if (command) {
      const lineCount = command.split(/\r?\n/u).filter((line) => line.trim().length > 0).length;
      if (description && lineCount > 2) {
        return truncateLine(description);
      }

      return pickFirstCommandLine(command);
    }
    if (description) return truncateLine(description);
  }

  if (category === "file") {
    const filePath = pickStringField(record, [
      "path",
      "file_path",
      "filePath",
      "target_file",
      "targetFile",
      "filename",
      "file",
    ]);
    if (filePath) return truncateLine(shortenHomePath(filePath));
  }

  if (category === "read") {
    const pattern = pickStringField(record, ["pattern", "query", "regex", "glob"]);
    const filePath = pickStringField(record, [
      "path",
      "file_path",
      "filePath",
      "directory",
      "dir",
      "target",
    ]);
    if (pattern && filePath) {
      return truncateLine(`${pattern}  in ${shortenHomePath(filePath)}`);
    }
    if (filePath) {
      const offset = typeof record["offset"] === "number" ? record["offset"] : null;
      const limit = typeof record["limit"] === "number" ? record["limit"] : null;
      const range =
        offset === null ? "" : limit === null ? `:${offset}+` : `:${offset}-${offset + limit}`;

      return truncateLine(`${shortenHomePath(filePath)}${range}`);
    }
    if (pattern) return truncateLine(pattern);
  }

  const genericValue = pickStringField(record, [
    "url",
    "query",
    "path",
    "file_path",
    "filePath",
    "command",
    "name",
    "title",
    "pipelineId",
    "operationId",
    "resource",
    "id",
    "summary",
    "description",
  ]);
  if (genericValue) return truncateLine(shortenHomePath(genericValue));

  const pairs = Object.entries(record)
    .filter(
      ([, value]) =>
        typeof value === "string" || typeof value === "number" || typeof value === "boolean",
    )
    .slice(0, 3)
    .map(([key, value]) => `${key}=${String(value)}`);

  return pairs.length > 0 ? truncateLine(pairs.join(" · ")) : normalizeToolName(rawName);
};

export const extractAgentActions = (
  segments: readonly LiveTurnSegment[],
): ExtractedAgentAction[] => {
  const toolSegments = segments.filter(
    (segment): segment is Extract<LiveTurnSegment, { kind: "tool" }> => segment.kind === "tool",
  );

  return toolSegments.map((segment, index) => {
    const { category, verbLabel } = classifyToolAction(segment.name);

    return {
      id: segment.id,
      index: index + 1,
      rawName: normalizeToolName(segment.name),
      verbLabel,
      category,
      target: summarizeActionTarget(segment.name, segment.input),
      status: segment.status,
      ...(segment.input === undefined ? {} : { input: segment.input }),
      ...(segment.output === undefined ? {} : { output: segment.output }),
    };
  });
};
