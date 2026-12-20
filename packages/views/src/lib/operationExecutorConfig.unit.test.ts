import { describe, expect, it } from "vitest";
import { buildConfig, parseExecutorDefaults, toggleObjectType } from "./operationExecutorConfig";

describe("shared operation editor and canvas configuration", () => {
  it("retains explicit empty tool permissions and assignment when switching agent modes", () => {
    const executor = {
      type: "agent",
      agentMode: "prompt",
      agent: "codex",
      model: "local",
      prompt: "old",
      assignmentReason: "assigned",
    } as const;
    const previous = { ...executor, allowedTools: [] };
    const defaults = parseExecutorDefaults({ executor: previous });
    const result = buildConfig({ ...defaults, agentMode: "skill", skillId: "notes" }, previous);
    expect(result.executor).toEqual({
      type: "agent",
      agentMode: "skill",
      skillId: "notes",
      agent: "codex",
      model: "local",
      allowedTools: [],
      assignmentReason: "assigned",
    });
    expect(result.executor).not.toHaveProperty("prompt");
  });
  it("does not infer a legacy script output mode or carry agent fields to scripts", () => {
    const defaults = parseExecutorDefaults({ executor: { type: "script", command: "echo local" } });
    expect(defaults.scriptOutputMode).toBeUndefined();
    const result = buildConfig(
      { ...defaults, scriptOutputMode: "manifest" },
      { type: "agent", allowedTools: ["read"] },
    );
    expect(result.executor).toEqual({
      type: "script",
      language: "bash",
      command: "echo local",
      outputMode: "manifest",
    });
  });
  it("retains at least one accepted object type", () => {
    expect(toggleObjectType(["file"], "file")).toEqual(["file"]);
    expect(toggleObjectType(["file", "folder"], "file")).toEqual(["folder"]);
  });
});
