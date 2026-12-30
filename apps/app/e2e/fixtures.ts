import { type Page, test as base, expect } from "@playwright/test";

export const appOrigin = `http://localhost:${process.env.PLAYWRIGHT_PORT ?? 9430}`;
const mockAgentControlDisabledByDefault = async (page: Page) => {
  await page.route("**/api/agent-threads**", async (route) => {
    const request = route.request();
    const pathname = new URL(request.url()).pathname;
    const headers = { "content-type": "application/json" };
    if (pathname === "/api/agent-threads/capabilities" && request.method() === "GET") {
      await route.fulfill({
        body: JSON.stringify({
          enabled: false,
          runtimes: [],
          toolContractVersion: 1,
          toolCount: 22,
        }),
        headers,
        status: 200,
      });

      return;
    }
    if (pathname === "/api/agent-threads" && request.method() === "GET") {
      await route.fulfill({ body: "[]", headers, status: 200 });

      return;
    }
    await route.fallback();
  });
};

/**
 * Shared fixture that captures JS errors on every page navigation.
 * Replaces the duplicated "no uncaught JS errors" pattern across all test files.
 */
export const test = base.extend<{ agentControlFallback: void; pageErrors: string[] }>({
  agentControlFallback: [
    async ({ page }, use) => {
      const login = await page.request.get("/api/local-session");
      expect(login.ok()).toBe(true);
      // Tests for Agent Control register more specific handlers after this fallback.
      // The separate quota API reads local provider accounts. Keep the suite offline.
      await page.route("**/api/usage/quotas**", (route) =>
        route.fulfill({
          json: {
            providers: [],
            todayTokens: 0,
            todayRuns: 0,
            monthTokens: 0,
            monthRuns: 0,
            fetchedAt: new Date().toISOString(),
          },
        }),
      );
      await mockAgentControlDisabledByDefault(page);
      await use();
    },
    { auto: true },
  ],
  pageErrors: async ({ page }, use) => {
    const errors: string[] = [];
    await page.addInitScript(() => {
      globalThis.localStorage.setItem("i18nextLng", "en");
      globalThis.localStorage.setItem(
        "ordine.theme",
        JSON.stringify({ state: { preference: "light" }, version: 0 }),
      );
    });
    page.on("pageerror", (err) => errors.push(err.message));
    await use(errors);
  },
});

/**
 * Assert no uncaught JS errors occurred during the test.
 */
export const expectNoJSErrors = (errors: string[]) => {
  expect(errors, `Uncaught JS errors: ${errors.join("; ")}`).toHaveLength(0);
};

/**
 * Navigate to a page and wait for the document to be ready.
 *
 * The application keeps background queries alive, so `networkidle` is not a
 * reliable readiness signal. Individual tests should wait for the UI state
 * they need after this helper returns.
 */
export const navigateAndWait = async (page: Page, path: string) => {
  await page.goto(path, { waitUntil: "domcontentloaded" });
  // CI 上 vite dev 冷启动首次按需编译可能超过默认 5s 断言超时(首个测试必挂、
  // 后续测试全过的典型 flake),这里单独放宽到 30s。
  await expect(page.getByTestId("workspace-tab-bar")).toBeVisible({ timeout: 30_000 });
};

/**
 * Assert the page rendered without Vite error overlay.
 */
export const expectNoErrorOverlay = async (page: Page) => {
  const errorOverlay = page.locator("vite-error-overlay");
  await expect(errorOverlay).toHaveCount(0);
};

export const getCanvasTitleInput = (page: Page) =>
  page.getByRole("textbox", { name: "Pipeline title" });

export const expectCanvasTitle = async (page: Page, title: string) => {
  await expect(getCanvasTitleInput(page)).toHaveValue(title);
};

export const saveCanvas = async (page: Page) => {
  const [saved] = await Promise.all([
    page.waitForResponse(
      (response) =>
        response.request().method() === "POST" &&
        new URL(response.url()).pathname === "/api/trpc/pipelines.update",
    ),
    page
      .getByTestId("canvas-top-chrome")
      .getByRole("button", { name: "Save", exact: true })
      .click(),
  ]);
  expect(saved.ok()).toBe(true);
  await expect(page.getByText("Pipeline saved", { exact: true }).first()).toBeVisible();
};

export const renameCanvasPipeline = async (page: Page, title: string) => {
  await getCanvasTitleInput(page).fill(title);
  await saveCanvas(page);
  await expectCanvasTitle(page, title);
};

/**
 * Standard smoke check: navigate, verify heading, no error overlay, no JS errors.
 */
export const smokeCheck = async (page: Page, path: string, pageErrors: string[]) => {
  await navigateAndWait(page, path);
  await expectNoErrorOverlay(page);
  expectNoJSErrors(pageErrors);
};

export const mockAgentControlBootstrap = async (page: Page) => {
  await page.route("**/api/agent-threads**", async (route) => {
    const url = new URL(route.request().url());
    const headers = { "content-type": "application/json" };
    if (url.pathname.endsWith("/agent-threads/capabilities")) {
      await route.fulfill({
        body: JSON.stringify({
          enabled: true,
          toolContractVersion: 1,
          toolCount: 22,
          runtimes: [
            {
              runtimeConfigId: "local-codex",
              runtime: "codex",
              name: "Codex",
              supported: true,
              reason: "Verified MCP-only control mode",
              controlModel: "gpt-5.6-luna",
              controlReasoningEffort: "xhigh",
            },
          ],
        }),
        headers,
        status: 200,
      });

      return;
    }
    if (url.pathname.endsWith("/agent-threads") && route.request().method() === "GET") {
      await route.fulfill({ body: "[]", headers, status: 200 });

      return;
    }
    await route.fallback();
  });
};
