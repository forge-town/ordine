import { describe, expect, it, vi, afterEach } from "vitest";
import { getSavedLanguage, resolveInitialLanguage } from "@repo/views/lib/i18n";

describe("resolveInitialLanguage", () => {
  it.each([
    ["en", "en"],
    ["en-US", "en"],
    ["zh", "zh"],
    ["zh-CN", "zh"],
    [undefined, "zh"],
    ["unsupported", "zh"],
  ])("normalizes %s before the first render", (savedLanguage, expected) => {
    expect(resolveInitialLanguage(savedLanguage)).toBe(expected);
  });
});

describe("getSavedLanguage", () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });
  it("falls back to a cookie when browser storage is blocked", () => {
    vi.spyOn(document, "cookie", "get").mockReturnValue("i18next=en");
    vi.spyOn(globalThis, "localStorage", "get").mockImplementation(() => {
      throw new Error("storage disabled");
    });
    expect(getSavedLanguage()).toBe("en");
  });
});
