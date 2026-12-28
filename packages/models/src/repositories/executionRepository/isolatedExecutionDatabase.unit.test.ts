import { describe, expect, it } from "vitest";
import { isolatedExecutionDatabase } from "./isolatedExecutionDatabase";

describe("isolatedExecutionDatabase", () => {
  const target = "127.0.0.1:36435/ordine_pipeline_v2_r5";
  it.each([`postgres://postgres@${target}`, `postgresql://fixture:test@${target}`])(
    "allows the dedicated fixture connection",
    (url) => {
      expect(isolatedExecutionDatabase(url)).toBe(url);
    },
  );
  it.each([
    undefined,
    "postgres://127.0.0.1:5432/ordine",
    `postgres://${target}?host=other`,
    `postgres://${target}_other`,
    `postgres://remote/${target}`,
    `https://${target}`,
  ])("rejects missing, overridden or unrelated targets", (url) => {
    expect(() => isolatedExecutionDatabase(url)).toThrow();
  });
});
