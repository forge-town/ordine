// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";

describe("desktop language on startup", () => {
  afterEach(() => {
    localStorage.clear();
    vi.restoreAllMocks();
    vi.resetModules();
  });

  it.each([
    ["zh-CN", "en", "zh"],
    ["en-US", "zh", "en"],
    [undefined, "en-US", "en"],
    [undefined, undefined, "zh"],
  ])(
    "opens the workspace in the saved language %s with cache %s",
    async (language, cache, expected) => {
      vi.spyOn(document, "cookie", "get").mockReturnValue("");
      if (language)
        localStorage.setItem("ordine_settings_v1", JSON.stringify({ language: { language } }));
      if (cache) localStorage.setItem("i18nextLng", cache);
      const { default: i18n } = await import("./i18n");
      expect(i18n.resolvedLanguage).toBe(expected);
      expect(document.documentElement.lang).toBe(expected);
      const next = expected === "zh" ? "en" : "zh";
      await i18n.changeLanguage(next);
      expect(document.documentElement.lang).toBe(next);
      expect(localStorage.getItem("i18nextLng")).toBe(next);
    },
  );
});
