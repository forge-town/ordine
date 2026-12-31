export type CodeTokenKind =
  | "plain"
  | "keyword"
  | "string"
  | "comment"
  | "number"
  | "function"
  | "operator"
  | "property";

export type CodeToken = {
  kind: CodeTokenKind;
  value: string;
};

const JS_KEYWORDS = new Set([
  "as",
  "async",
  "await",
  "break",
  "case",
  "catch",
  "class",
  "const",
  "continue",
  "default",
  "delete",
  "do",
  "else",
  "export",
  "extends",
  "false",
  "finally",
  "for",
  "from",
  "function",
  "if",
  "import",
  "in",
  "instanceof",
  "let",
  "new",
  "null",
  "of",
  "return",
  "static",
  "super",
  "switch",
  "this",
  "throw",
  "true",
  "try",
  "typeof",
  "undefined",
  "var",
  "void",
  "while",
  "yield",
]);

const PYTHON_KEYWORDS = new Set([
  "and",
  "as",
  "assert",
  "async",
  "await",
  "break",
  "class",
  "continue",
  "def",
  "del",
  "elif",
  "else",
  "except",
  "False",
  "finally",
  "for",
  "from",
  "global",
  "if",
  "import",
  "in",
  "is",
  "lambda",
  "None",
  "nonlocal",
  "not",
  "or",
  "pass",
  "raise",
  "return",
  "True",
  "try",
  "while",
  "with",
  "yield",
]);

const SHELL_KEYWORDS = new Set([
  "case",
  "do",
  "done",
  "elif",
  "else",
  "esac",
  "export",
  "fi",
  "for",
  "function",
  "if",
  "in",
  "local",
  "readonly",
  "return",
  "set",
  "then",
  "unset",
  "until",
  "while",
]);

type NormalizedLang = "javascript" | "python" | "shell" | "json" | "text";

export const normalizeCodeLanguage = (language?: string | null): NormalizedLang => {
  const lower = (language ?? "").trim().toLowerCase();
  if (["js", "javascript", "mjs", "cjs", "ts", "typescript", "jsx", "tsx"].includes(lower)) {
    return "javascript";
  }
  if (["py", "python", "python3"].includes(lower)) return "python";
  if (["sh", "bash", "zsh", "shell"].includes(lower)) return "shell";
  if (["json", "jsonc"].includes(lower)) return "json";

  return "text";
};

const getKeywords = (lang: NormalizedLang): ReadonlySet<string> => {
  if (lang === "javascript") return JS_KEYWORDS;
  if (lang === "python") return PYTHON_KEYWORDS;
  if (lang === "shell") return SHELL_KEYWORDS;

  return new Set();
};

const readQuoted = (line: string, start: number, quote: string): number => {
  const state = { pos: start + 1 };
  while (state.pos < line.length) {
    const ch = line[state.pos];
    if (ch === "\\") {
      state.pos += 2;
      continue;
    }
    if (ch === quote) {
      return state.pos + 1;
    }
    state.pos += 1;
  }

  return line.length;
};

const tokenizeLine = (line: string, lang: NormalizedLang): CodeToken[] => {
  if (lang === "text" || line.length === 0) {
    return [{ kind: "plain", value: line }];
  }

  const keywords = getKeywords(lang);
  const tokens: CodeToken[] = [];
  const cursor = { index: 0 };

  const pushToken = (kind: CodeTokenKind, value: string) => {
    if (!value) return;
    const prev = tokens.at(-1);
    if (prev && prev.kind === kind) {
      prev.value += value;

      return;
    }
    tokens.push({ kind, value });
  };

  while (cursor.index < line.length) {
    const i = cursor.index;
    const ch = line[i]!;
    const rest = line.slice(i);

    if ((lang === "javascript" || lang === "json") && rest.startsWith("//")) {
      pushToken("comment", rest);
      break;
    }
    if ((lang === "python" || lang === "shell") && ch === "#") {
      pushToken("comment", rest);
      break;
    }
    if (lang === "javascript" && rest.startsWith("/*")) {
      const end = line.indexOf("*/", i + 2);
      const next = end === -1 ? line.length : end + 2;
      pushToken("comment", line.slice(i, next));
      cursor.index = next;
      continue;
    }

    if (ch === '"' || ch === "'" || (lang === "javascript" && ch === "`")) {
      const next = readQuoted(line, i, ch);
      const value = line.slice(i, next);
      const trailing = line.slice(next).trimStart();
      pushToken(lang === "json" && trailing.startsWith(":") ? "property" : "string", value);
      cursor.index = next;
      continue;
    }

    if (/\d/u.test(ch) && (i === 0 || !/[A-Za-z0-9_$]/u.test(line[i - 1]!))) {
      const match = /^(?:0x[\da-fA-F]+|\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/u.exec(rest);
      if (match) {
        pushToken("number", match[0]);
        cursor.index = i + match[0].length;
        continue;
      }
    }

    if (lang === "shell" && ch === "$") {
      const match = /^\$(?:\{[^}]+\}|[A-Za-z_][A-Za-z0-9_]*|\d+)/u.exec(rest);
      if (match) {
        pushToken("property", match[0]);
        cursor.index = i + match[0].length;
        continue;
      }
    }

    if (/[A-Za-z_$]/u.test(ch)) {
      const match = /^[A-Za-z_$][A-Za-z0-9_$]*/u.exec(rest);
      if (match) {
        const word = match[0];
        const nextIdx = i + word.length;
        if (lang === "json" && (word === "true" || word === "false" || word === "null")) {
          pushToken("keyword", word);
        } else if (keywords.has(word)) {
          pushToken("keyword", word);
        } else if (line[nextIdx] === "(") {
          pushToken("function", word);
        } else if (i > 0 && line[i - 1] === ".") {
          pushToken("property", word);
        } else {
          pushToken("plain", word);
        }
        cursor.index = nextIdx;
        continue;
      }
    }

    if (/[=<>!+\-*/%&|^~?:]/u.test(ch)) {
      pushToken("operator", ch);
      cursor.index = i + 1;
      continue;
    }

    pushToken("plain", ch);
    cursor.index = i + 1;
  }

  return tokens;
};

export const tokenizeCode = (code: string, language?: string | null): CodeToken[][] => {
  const normalized = normalizeCodeLanguage(language);
  const lines = code.replaceAll(/\r\n?/gu, "\n").split("\n");

  return lines.map((line) => tokenizeLine(line, normalized));
};
