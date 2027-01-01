import { describe, expect, it, vi } from "vitest";
import { createThemeStore } from "./themeStore";
import { applySkin, resolveIsDark } from "./ThemeProvider";

describe("themeStore", () => {
  it("stores an explicit theme preference and skin", () => {
    const store = createThemeStore();

    expect(store.getState().skin).toBe("default");

    store.getState().setPreference("dark");
    store.getState().setSkin("pixel");

    expect(store.getState().preference).toBe("dark");
    expect(store.getState().skin).toBe("pixel");
  });

  it("applies and clears data-skin on documentElement", () => {
    applySkin("pixel");
    expect(document.documentElement.dataset.skin).toBe("pixel");

    applySkin("default");
    expect(document.documentElement.dataset.skin).toBeUndefined();
  });

  it("resolves system theme from matchMedia", () => {
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({ matches: true })),
    );

    expect(resolveIsDark("system")).toBe(true);
    expect(resolveIsDark("light")).toBe(false);

    vi.unstubAllGlobals();
  });
});
