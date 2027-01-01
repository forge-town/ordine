import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it } from "vitest";
import { ThemeApplier, ThemeStoreProvider } from "../../../../store/themeStore";
import { render } from "../../../../test/test-wrapper";
import { AppearanceSection } from "./AppearanceSection";

describe("AppearanceSection", () => {
  afterEach(() => {
    delete document.documentElement.dataset.skin;
    localStorage.removeItem("ordine.theme");
  });

  it("switches between default modern skin and pixel skin and updates document data-skin", async () => {
    const user = userEvent.setup();
    render(
      <ThemeStoreProvider>
        <ThemeApplier />
        <AppearanceSection />
      </ThemeStoreProvider>,
    );

    const defaultOption = screen.getByTestId("skin-option-default");
    const pixelOption = screen.getByTestId("skin-option-pixel");

    expect(defaultOption).toHaveAttribute("aria-pressed", "true");
    expect(pixelOption).toHaveAttribute("aria-pressed", "false");

    await user.click(pixelOption);

    expect(pixelOption).toHaveAttribute("aria-pressed", "true");
    expect(defaultOption).toHaveAttribute("aria-pressed", "false");
    expect(document.documentElement.dataset.skin).toBe("pixel");

    await user.click(defaultOption);

    expect(defaultOption).toHaveAttribute("aria-pressed", "true");
    expect(document.documentElement.dataset.skin).toBeUndefined();
  });
});
