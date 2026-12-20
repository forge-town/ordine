import { expect } from "@playwright/test";
import { test, smokeCheck, expectNoJSErrors } from "./fixtures";

test.describe("Settings Page", () => {
  test("reports a failed save and stays usable when browser storage is blocked", async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.addInitScript(() => {
      for (const key of ["localStorage", "sessionStorage"]) {
        Object.defineProperty(globalThis, key, {
          get() {
            throw new DOMException("Storage disabled", "SecurityError");
          },
        });
      }
    });
    await page.goto("/settings");
    const save = page.getByRole("button", { name: /^(Save changes|保存更改)$/i });
    await save.click();
    await expect(page.getByText(/Could not save settings|设置未保存/).first()).toBeVisible();
    await expect(save).toBeEnabled();
    expectNoJSErrors(errors);
  });

  test("page renders correctly", async ({ page, pageErrors }) => {
    await smokeCheck(page, "/settings", pageErrors);
  });
});
