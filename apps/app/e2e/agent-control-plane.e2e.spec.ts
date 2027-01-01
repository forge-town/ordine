import { mkdir } from "node:fs/promises";
import { join } from "node:path";
import { expect, type Page, type TestInfo } from "@playwright/test";
import {
  mockAgentControlBootstrap,
  expectNoErrorOverlay,
  expectNoJSErrors,
  navigateAndWait,
  test,
} from "./fixtures";

const attachScreenshot = async (page: Page, testInfo: TestInfo, name: string) => {
  const visualDir = process.env.AGENT_CONTROL_VISUAL_DIR;
  if (visualDir) {
    await mkdir(visualDir, { recursive: true });
    const screenshotPath = join(visualDir, `${name}.png`);
    await page.screenshot({ animations: "disabled", fullPage: true, path: screenshotPath });
    await testInfo.attach(name, { contentType: "image/png", path: screenshotPath });

    return;
  }
  await testInfo.attach(name, {
    body: await page.screenshot({ animations: "disabled", fullPage: true }),
    contentType: "image/png",
  });
};

test.describe("ORDINE Agent Control Plane", () => {
  test.beforeEach(async ({ page }) => {
    await mockAgentControlBootstrap(page);
  });

  test("keeps the global composer and thread state across application routes", async ({
    page,
    pageErrors,
  }, testInfo) => {
    await page.setViewportSize({ height: 900, width: 1440 });
    await navigateAndWait(page, "/pipelines");

    const trigger = page.getByTestId("agent-surface-open");
    await trigger.click();
    const composer = page.getByTestId("agent-composer-input");
    await expect(composer).toBeEnabled();
    await composer.fill("Inspect this page without a Canvas snapshot");
    await expect(page.getByTestId("global-agent-panel")).toBeVisible();
    await expect(
      page.getByTestId("global-agent-panel").getByText("ORDINE Agent Control", { exact: true }),
    ).toBeVisible();
    await expect(page.getByTestId("agent-composer-submit")).toBeEnabled();
    await expect(page.getByText("What would you like to build?", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await expect(page.getByTestId("global-agent-panel")).toBeHidden();

    await page.getByRole("link", { name: "Settings" }).click();
    await expect(page).toHaveURL(/\/settings$/);
    await trigger.click();
    await expect(composer).toHaveValue("Inspect this page without a Canvas snapshot");

    await expectNoErrorOverlay(page);
    expectNoJSErrors(pageErrors);
    await attachScreenshot(page, testInfo, "global-agent-drawer-desktop");
  });

  test("reuses the Agent panel on Canvas and respects responsive reduced-motion layout", async ({
    page,
    pageErrors,
  }, testInfo) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ height: 900, width: 1440 });
    await navigateAndWait(page, "/canvas");

    const trigger = page.getByTestId("agent-surface-open");
    const canvasPanel = page.getByTestId("canvas-agent-panel-shell");
    await expect(trigger).toHaveCount(0);
    await page.getByTestId("canvas-v2-agent-reopen").click();
    await expect(canvasPanel.getByTestId("global-agent-panel")).toBeVisible();
    await expect(
      canvasPanel.getByText("What would you like to build?", { exact: true }),
    ).toBeVisible();

    const transitionDuration = await canvasPanel.evaluate(
      (element) => getComputedStyle(element).transitionDuration,
    );
    expect(Number.parseFloat(transitionDuration)).toBeLessThanOrEqual(0.000_02);
    await attachScreenshot(page, testInfo, "canvas-agent-panel-desktop");

    await page.setViewportSize({ height: 844, width: 390 });
    await expect(canvasPanel).toBeVisible();
    const panelBox = await canvasPanel.boundingBox();
    expect(panelBox).not.toBeNull();
    expect(panelBox?.width ?? Number.POSITIVE_INFINITY).toBeLessThanOrEqual(390);
    await attachScreenshot(page, testInfo, "canvas-agent-panel-mobile");

    await expectNoErrorOverlay(page);
    expectNoJSErrors(pageErrors);
  });
});
