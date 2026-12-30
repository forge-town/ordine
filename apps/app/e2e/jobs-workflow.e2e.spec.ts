import postgres from "postgres";
import { expect } from "@playwright/test";
import {
  test,
  expectCanvasTitle,
  expectNoJSErrors,
  navigateAndWait,
  renameCanvasPipeline,
  saveCanvas,
} from "./fixtures";

test.describe("Job execution workflow", () => {
  test("runs a Script Operation Pipeline and reopens the persisted Job", async ({
    page,
    pageErrors,
  }, testInfo) => {
    test.setTimeout(60_000);
    const runId = `${Date.now()}-${testInfo.workerIndex}-${testInfo.repeatEachIndex}`;
    const operationName = `Job Operation ${runId}`;
    const pipelineName = `Job Pipeline ${runId}`;

    await navigateAndWait(page, "/pipelines/operations");
    await page.getByRole("button", { name: "New Operation" }).first().click();
    await page.getByPlaceholder("e.g. Run ESLint").fill(operationName);
    await page
      .getByPlaceholder("Describe the task and how to verify the result")
      .fill("Produces deterministic output for the Job workflow");
    await page.getByRole("button", { name: "Script Execute a shell script" }).click();
    await page.getByPlaceholder("e.g. eslint src/ --fix").fill(`printf '%s' 'job-${runId}'`);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page).toHaveURL(/\/pipelines\/operations\/op-[^/?]+$/);
    const operationId = page.url().split("/").at(-1);
    expect(operationId).toBeTruthy();

    await navigateAndWait(page, "/pipelines");
    await page.locator("main").getByRole("button", { name: "New Pipeline", exact: true }).click();
    await expect(page).toHaveURL(/\/canvas\?id=pipeline-/);
    const pipelineId = new URL(page.url()).searchParams.get("id");
    expect(pipelineId).toBeTruthy();
    await renameCanvasPipeline(page, pipelineName);

    await page.getByTestId("canvas-component-panel-toggle").click();
    const componentPanel = page.getByTestId("canvas-component-panel");
    const operationEntry = componentPanel.getByRole("button", { name: new RegExp(operationName) });
    await expect(operationEntry).toBeVisible();
    await operationEntry.click();
    await expect(page.locator(".react-flow__node-operation")).toHaveCount(1);

    await saveCanvas(page);
    await page.reload();
    await expect(
      page.locator(".react-flow__node-operation").getByRole("textbox", { name: "Node label" }),
    ).toHaveValue(operationName);
    const runButton = page.getByTestId("canvas-v2-run");
    await expect(runButton).toBeEnabled();
    const [response] = await Promise.all([
      page.waitForResponse(
        (res) => res.url().endsWith("/run-requests") && res.request().method() === "POST",
        { timeout: 15_000 },
      ),
      page
        .waitForResponse(
          (res) => new URL(res.url()).pathname === "/api/trpc/pipelines.publishExecution",
        )
        .then(async (published) => {
          expect(published.ok(), await published.text()).toBe(true);
        }),
      runButton.click(),
    ]);
    const receipt = await response.json();
    expect(receipt).toMatchObject({ state: "awaiting_approval" });
    const runConsole = page.getByTestId("canvas-run-console");
    const approval = runConsole.getByTestId("execution-approval-card");
    await expect(approval).toContainText(pipelineName, { timeout: 20_000 });
    await approval.getByRole("button", { name: "Confirm run" }).click();
    const job = runConsole.getByTestId("execution-job-card");
    await expect(job).toContainText("Succeeded", { timeout: 30_000 });
    await expect(job.getByTestId("operation-sessions")).toContainText("Outputs · result");
    await navigateAndWait(page, "/pipelines/jobs");
    const row = page.getByTestId(/^jobs-table-row-/).filter({ hasText: pipelineName });
    await expect(row).toContainText(pipelineName);
    await expect(row).toContainText(/Completed|Succeeded|成功|完成/, { timeout: 30_000 });
    await row.getByText(pipelineName, { exact: true }).click();
    await expect(page.getByTestId("job-step-timeline")).toContainText(operationName);
    await page.reload();
    await expect(page.getByTestId("job-step-timeline")).toContainText(operationName);
    // This one-node graph has no pipeline output mapping. The value belongs to the step.
    const jobId = page.url().split("/").at(-1);
    if (!jobId) throw new Error("Missing Job ID");
    const sql = postgres(
      process.env.PLAYWRIGHT_DATABASE_URL ??
        "postgresql://postgres:postgres@localhost:5432/ordine_playwright",
      { max: 1 },
    );
    const outputs =
      await sql`select outputs from playwright_execution.execution_node_attempts where job_id=${jobId} and state='succeeded'`.finally(
        () => sql.end(),
      );
    expect(outputs).toEqual([{ outputs: { result: [{ kind: "text", value: `job-${runId}` }] } }]);
    await page.getByTestId("job-detail-open-canvas").click();
    await expect(page).toHaveURL(new RegExp(`/canvas\\?id=${pipelineId}$`));
    await expectCanvasTitle(page, pipelineName);
    expectNoJSErrors(pageErrors);
  });
});
