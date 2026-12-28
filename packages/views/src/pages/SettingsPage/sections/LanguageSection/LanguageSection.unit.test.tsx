import { describe, expect, it } from "vitest";
import { render, screen } from "@testing-library/react";
import { ThemeStoreProvider } from "../../../../store/themeStore";
import { SettingsPageStoreProvider } from "../../_store";
import { LanguageSection } from "./LanguageSection";

const renderWithStore = (initial = {}) =>
  render(
    <ThemeStoreProvider>
      <SettingsPageStoreProvider initialSettings={initial}>
        <LanguageSection />
      </SettingsPageStoreProvider>
    </ThemeStoreProvider>,
  );

describe("LanguageSection", () => {
  it("labels the active language without duplicate headings", () => {
    renderWithStore({
      language: { language: "zh-CN", timezone: "Asia/Shanghai" },
    });
    expect(screen.getByText("语言")).toBeInTheDocument();
  });

  it("displays the localized label instead of a locale code", () => {
    renderWithStore({
      language: { language: "zh-CN", timezone: "Asia/Shanghai" },
    });
    expect(screen.getAllByRole("combobox")[0]).toHaveTextContent("简体中文");
  });
});
