import { describe, expect, it } from "vitest";
import { buildAutoSystemPrompt } from "./autoSystemPrompt";

describe("buildAutoSystemPrompt", () => {
  it("returns empty string when neither name nor description is provided", () => {
    expect(buildAutoSystemPrompt({ name: "  ", description: "", tags: "" })).toBe("");
  });

  it("synthesizes a structured Chinese domain-aware system prompt from name, description, and tags", () => {
    const prompt = buildAutoSystemPrompt({
      name: "前端架构师",
      description: "负责高质感界面设计与前端实现，确保桌面端和窄屏无溢出",
      tags: "前端, UI",
    });

    expect(prompt).toContain("你是「前端架构师」");
    expect(prompt).toContain("核心职责：");
    expect(prompt).toContain("- 负责高质感界面设计与前端实现");
    expect(prompt).toContain("- 确保桌面端和窄屏无溢出");
    expect(prompt).toContain("重点覆盖「前端、UI」");
    expect(prompt).toContain("优先复用现有设计系统与组件库");
    expect(prompt).toContain("输出规范：");
  });

  it("synthesizes an English system prompt when inputs are in English", () => {
    const prompt = buildAutoSystemPrompt({
      name: "Code Reviewer",
      description: "Review PR diffs for bugs, edge cases, and type safety",
      tags: ["review", "qa"],
    });

    expect(prompt).toContain('You are "Code Reviewer"');
    expect(prompt).toContain("Core Responsibilities:");
    expect(prompt).toContain("Ground every finding in real code");
    expect(prompt).toContain("Output Standards:");
  });
});
