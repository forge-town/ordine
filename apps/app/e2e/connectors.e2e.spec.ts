import { resolve } from "node:path";
import { expect, type Page } from "@playwright/test";
import { appOrigin, expectNoJSErrors, navigateAndWait, test } from "./fixtures";

const fakeMcpServer = resolve(
  import.meta.dirname,
  "../../../packages/agent/src/mcp/mcpFakeServer.mjs",
);

const mutateConnector = async (
  page: Page,
  method: "create" | "update" | "connect",
  input: unknown,
) =>
  page.request.post(`/api/trpc/connectors.${method}?batch=1`, {
    headers: { Origin: appOrigin },
    data: { 0: { json: input } },
  });

test.describe("Connectors Page", () => {
  test("saves a direct API configuration without claiming a verified handshake", async ({
    page,
    pageErrors,
  }) => {
    await navigateAndWait(page, "/connectors");
    const action = page.getByTestId("connector-action-webhook");
    const endpoint = page.getByTestId("connector-field-webhook-endpointUrl");
    const url = "https://example.invalid/ordine-hook";
    await page.getByRole("textbox", { name: "Search" }).fill("Webhook");
    await expect(page.getByTestId("connector-card-github")).toBeHidden();
    await action.click();
    await endpoint.fill(url);
    await page.getByTestId("connector-save-button").click();
    await expect(endpoint).toBeHidden();
    await page.reload();
    await expect(page.getByTestId("connector-status-webhook")).toHaveText("未连接");
    await page.getByTestId("connectors-filter-connected").click();
    await expect(action).toBeHidden();
    await page.getByTestId("connectors-filter-automation").click();
    await action.click();
    await expect(endpoint).toHaveValue(url);
    await page.getByTestId("connector-disconnect-button").click();
    await expect(endpoint).toBeHidden();
    await action.click();
    await expect(endpoint).toHaveValue("");
    expectNoJSErrors(pageErrors);
  });
  test("performs an MCP handshake and invalidates tools after changing the command", async ({
    page,
  }) => {
    const id = crypto.randomUUID();
    const config = { transport: "stdio", command: "node", args: [fakeMcpServer] };
    const created = await mutateConnector(page, "create", {
      id,
      method: "mcp",
      name: `QA MCP ${id}`,
      scopes: "files, write",
      config,
    });
    const createdBody = await created.json();
    expect(createdBody[0].result.data.json.status).toBe("needs_setup");
    const connected = await mutateConnector(page, "connect", { id });
    const connectedBody = await connected.json();
    expect(connectedBody[0].result.data.json).toMatchObject({
      status: "connected",
      config: { tools: expect.arrayContaining([expect.objectContaining({ name: "read_file" })]) },
    });
    const changed = await mutateConnector(page, "update", {
      id,
      patch: { config: { ...config, command: "node-does-not-exist" } },
    });
    const changedBody = await changed.json();
    const updated = changedBody[0].result.data.json;
    expect(updated.status).toBe("needs_setup");
    expect(updated.config.tools).toBeUndefined();
    const failed = await mutateConnector(page, "connect", { id });
    expect(failed.ok()).toBe(false);
    const failedBody = await failed.json();
    expect(failedBody[0].error.json.message).toContain("Connect connector failed");
    const persisted = await page.request.get("/api/trpc/connectors.getById", {
      params: { input: JSON.stringify({ json: { id } }) },
    });
    const persistedBody = await persisted.json();
    expect(persistedBody.result.data.json.status).toBe("error");
  });
});
