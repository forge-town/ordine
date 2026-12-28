import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { RunRequestInputSchema } from "@repo/schemas";
import { createCanvasPageStore, CanvasPageStoreContext } from "../_store";
import {
  beginSubmission,
  idleSubmission,
  uncertainSubmission,
} from "../../../execution/submission";
import { RunConsole } from "./RunConsole";
import "../../../test/use-test-language";

vi.mock("../../../components/ExecutionRequest/ExecutionRequestCard", () => ({
  ExecutionRequestCard: ({ requestId }: { requestId: string }) => (
    <div data-testid="v2-request">{requestId}</div>
  ),
}));
const mount = (visible = true, submitting = false) => {
  const store = createCanvasPageStore([], []);
  const request = RunRequestInputSchema.parse({
    apiVersion: 2,
    requestId: crypto.randomUUID(),
    pipelineId: "published",
    expectedRevision: 1,
  });
  store.setState({
    isConsoleOpen: true,
    executionSubmission: submitting
      ? beginSubmission(idleSubmission(), request)
      : uncertainSubmission(beginSubmission(idleSubmission(), request), "查询原请求"),
  });
  render(
    <CanvasPageStoreContext.Provider value={store}>
      <RunConsole visible={visible} />
    </CanvasPageStoreContext.Provider>,
  );

  return { store, request };
};
describe("Canvas v2 RunConsole", () => {
  it("does not read a receipt before the submission has completed", () => {
    mount(true, true);
    expect(screen.queryByTestId("v2-request")).not.toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Submitting run request");
  });
  it("keeps the original console shell and renders the exact v2 request", () => {
    const { request } = mount();
    expect(screen.getByTestId("canvas-run-console")).toHaveClass("absolute", "bottom-16");
    expect(screen.getByTestId("v2-request")).toHaveTextContent(request.requestId);
  });
  it("keeps request recovery mounted when the console closes", () => {
    mount(false);
    expect(screen.getByTestId("canvas-run-console")).not.toBeVisible();
    expect(screen.getByTestId("v2-request")).toBeInTheDocument();
  });
  it("collapses and closes without clearing or cancelling the execution", () => {
    const { store, request } = mount();
    fireEvent.click(screen.getByTestId("run-console-toggle"));
    expect(store.getState().isConsoleCollapsed).toBe(true);
    fireEvent.click(screen.getByTestId("run-console-close"));
    expect(store.getState().isConsoleOpen).toBe(false);
    expect(store.getState().executionSubmission.request?.requestId).toBe(request.requestId);
  });
});

const history = vi.hoisted(() => ({
  data: [
    { id: "older", pipelineId: "draft", pipelineRevision: 1, createdAt: "2026-12-18T10:00:00Z" },
    {
      id: "another",
      pipelineId: "elsewhere",
      pipelineRevision: 4,
      createdAt: "2026-12-20T10:00:00Z",
    },
    { id: "latest", pipelineId: "draft", pipelineRevision: 2, createdAt: "2026-12-19T10:00:00Z" },
  ],
}));
vi.mock("@refinedev/core", () => ({
  useList: () => ({ result: history, query: { isLoading: false, isError: false } }),
}));
vi.mock("../../../components/ExecutionRequest/ExecutionJobCard", () => ({
  ExecutionJobCard: ({ jobId }: { jobId: string }) => (
    <output data-testid="history-job">{jobId}</output>
  ),
}));

it("opens only this pipeline's most recent historical job without creating a submission", () => {
  const store = createCanvasPageStore([], [], "draft");
  render(
    <CanvasPageStoreContext.Provider value={store}>
      <RunConsole />
    </CanvasPageStoreContext.Provider>,
  );
  expect(screen.getByTestId("history-job")).toHaveTextContent("latest");
  expect(store.getState().executionSubmission).toEqual(idleSubmission());
});
it("does not display an unrelated job for a new pipeline", () => {
  const store = createCanvasPageStore([], [], "empty");
  render(
    <CanvasPageStoreContext.Provider value={store}>
      <RunConsole />
    </CanvasPageStoreContext.Provider>,
  );
  expect(screen.queryByTestId("history-job")).not.toBeInTheDocument();
  expect(screen.getByRole("status")).toHaveTextContent("No runs yet");
});
