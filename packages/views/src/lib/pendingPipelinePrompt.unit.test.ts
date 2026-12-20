import { beforeEach, describe, expect, it, vi, afterEach } from "vitest";
import { savePendingPipelinePrompt, takePendingPipelinePrompt } from "./pendingPipelinePrompt";

describe("pendingPipelinePrompt", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("hands off the prompt once to its target canvas if session storage throws", () => {
    vi.spyOn(globalThis, "sessionStorage", "get").mockImplementation(() => {
      throw new Error("Storage disabled");
    });
    savePendingPipelinePrompt("local draft", null, "target");
    expect(takePendingPipelinePrompt("another")).toBeNull();
    expect(takePendingPipelinePrompt("target")).toEqual({ prompt: "local draft" });
    expect(takePendingPipelinePrompt("target")).toBeNull();
  });

  beforeEach(() => {
    globalThis.sessionStorage.clear();
  });

  it("takes a saved prompt exactly once", () => {
    savePendingPipelinePrompt("build a hackathon scout", {
      runtimeConfigId: "runtime-codex",
      model: "gpt-5.6",
      reasoningEffort: "high",
      speed: "priority",
    });

    expect(takePendingPipelinePrompt()).toEqual({
      prompt: "build a hackathon scout",
      runtimeId: "runtime-codex",
      model: "gpt-5.6",
      reasoningEffort: "high",
      speed: "priority",
    });
    expect(takePendingPipelinePrompt()).toBeNull();
  });

  it("retains a bound prompt until the intended pipeline is mounted", () => {
    savePendingPipelinePrompt("draft", null, "pipeline-a");
    expect(takePendingPipelinePrompt("pipeline-b")).toBeNull();
    expect(takePendingPipelinePrompt()).toBeNull();
    expect(takePendingPipelinePrompt("pipeline-a")?.prompt).toBe("draft");
    expect(takePendingPipelinePrompt("pipeline-a")).toBeNull();
  });

  it("ignores malformed stored values without breaking the canvas", () => {
    sessionStorage.setItem("ordine.pendingPipelinePrompt", "null");
    expect(takePendingPipelinePrompt()).toBeNull();
  });

  it("returns null when nothing was saved", () => {
    expect(takePendingPipelinePrompt()).toBeNull();
  });

  it("overwrites a previous pending prompt with the latest one", () => {
    savePendingPipelinePrompt("first");
    savePendingPipelinePrompt("second");

    expect(takePendingPipelinePrompt()).toEqual({ prompt: "second" });
    expect(takePendingPipelinePrompt()).toBeNull();
  });

  it("reads the legacy plain-text prompt format", () => {
    globalThis.sessionStorage.setItem("ordine.pendingPipelinePrompt", "legacy prompt");

    expect(takePendingPipelinePrompt()).toEqual({ prompt: "legacy prompt" });
  });
});
