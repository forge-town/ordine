import type { AgentRuntime } from "@repo/schemas";
import { tmpdir } from "node:os";
import { spawnCommand } from "../spawn/spawnCommand";

export type RuntimeCliCapabilities = {
  structuredOutput: boolean;
  partialMessages: boolean;
  resume: boolean;
  sessionId: boolean;
  skipPermissions: boolean;
  reasoningEffort: boolean;
  variant: boolean;
  autoPermissions: boolean;
};

const runHelp = (path: string, args: readonly string[]): Promise<string> =>
  new Promise((resolve) => {
    const child = spawnCommand(path, args, {
      cwd: tmpdir(),
      stdio: ["pipe", "pipe", "pipe"],
      env: { ...process.env },
    });
    const chunks: Buffer[] = [];
    const state = { settled: false };
    child.stdin.end();
    child.stdout.on("data", (chunk: Buffer) => chunks.push(chunk));
    child.stderr.on("data", (chunk: Buffer) => chunks.push(chunk));
    const timer = setTimeout(() => {
      if (state.settled) return;
      state.settled = true;
      child.kill("SIGTERM");
      resolve("");
    }, 5000);
    const finish = () => {
      if (state.settled) return;
      state.settled = true;
      clearTimeout(timer);
      resolve(Buffer.concat(chunks).toString("utf8"));
    };
    child.on("error", finish);
    child.on("close", finish);
  });

export const probeRuntimeCapabilities = async ({
  runtime,
  path,
}: {
  runtime: AgentRuntime;
  path: string;
}): Promise<RuntimeCliCapabilities> => {
  if (runtime === "claude-code") {
    const help = await runHelp(path, ["-p", "--help"]);

    return {
      structuredOutput: help.includes("--input-format") && help.includes("--output-format"),
      partialMessages: help.includes("--include-partial-messages"),
      resume: help.includes("--resume"),
      sessionId: help.includes("--session-id"),
      skipPermissions: help.includes("bypassPermissions"),
      reasoningEffort: help.includes("--effort"),
      variant: false,
      autoPermissions: false,
    };
  }
  if (runtime === "codex") {
    const [execHelp, resumeHelp] = await Promise.all([
      runHelp(path, ["exec", "--help"]),
      runHelp(path, ["exec", "resume", "--help"]),
    ]);

    return {
      structuredOutput: execHelp.includes("--json"),
      partialMessages: false,
      resume: resumeHelp.length > 0 && !/unrecognized|unexpected argument/i.test(resumeHelp),
      sessionId: false,
      skipPermissions: false,
      reasoningEffort: true,
      variant: false,
      autoPermissions: false,
    };
  }
  if (runtime === "opencode") {
    const help = await runHelp(path, ["run", "--help"]);

    return {
      structuredOutput: help.includes("--format") && /json/i.test(help),
      partialMessages: false,
      resume: help.includes("--session") || /(?:^|\s)-s(?:,|\s)/m.test(help),
      sessionId: false,
      skipPermissions: help.includes("--dangerously-skip-permissions"),
      reasoningEffort: false,
      variant: help.includes("--variant"),
      autoPermissions: help.includes("--auto"),
    };
  }
  if (runtime === "pi-agent") {
    const help = await runHelp(path, ["--help"]);

    return {
      structuredOutput: help.includes("--mode") && /\brpc\b/i.test(help),
      partialMessages: true,
      resume: help.includes("--session") || help.includes("--continue"),
      sessionId: false,
      skipPermissions: false,
      reasoningEffort: help.includes("--thinking"),
      variant: false,
      autoPermissions: false,
    };
  }

  return {
    structuredOutput: false,
    partialMessages: false,
    resume: false,
    sessionId: false,
    skipPermissions: false,
    reasoningEffort: false,
    variant: false,
    autoPermissions: false,
  };
};
