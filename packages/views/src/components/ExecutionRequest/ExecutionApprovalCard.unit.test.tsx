import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { ExecutionApprovalCard } from "./ExecutionApprovalCard";

const fixtures = vi.hoisted(() => ({
  refetch: vi.fn(async () => ({})),
  mutate: vi.fn(),
  approval: {
    id: "approval-1",
    state: "pending" as const,
    expiresAt: new Date(Date.now() + 60_000).toISOString(),
    prepared: {
      pipeline: { name: "PPT 文案检查", revision: 2 },
      operations: [],
      inputs: {},
      inputArtifacts: [],
      resolvedNodes: {},
      risk: { reasons: [] },
    },
  },
}));

vi.mock("@refinedev/core", () => ({
  useOne: () => ({
    result: fixtures.approval,
    query: { isLoading: false, error: null, refetch: fixtures.refetch },
  }),
  useCreate: () => ({ mutateAsync: fixtures.mutate }),
}));

describe("ExecutionApprovalCard", () => {
  beforeEach(() => {
    fixtures.refetch.mockReset();
    fixtures.mutate.mockReset();
  });

  it("keeps the confirm button locked after approval succeeds instead of bouncing back to enabled", async () => {
    const receipt = {
      apiVersion: 2 as const,
      requestId: "req-1",
      state: "accepted" as const,
      jobId: "job-1",
    };
    fixtures.mutate.mockResolvedValue({ data: receipt });
    const handleDecision = vi.fn();

    render(
      <ExecutionApprovalCard approvalId="approval-1" surface="agent" onDecision={handleDecision} />,
    );

    const card = screen.getByTestId("execution-approval-card");
    expect(card.className).toContain("rounded-[4px]");

    const confirmButton = screen.getByRole("button", { name: "确认运行" });
    fireEvent.click(confirmButton);

    await waitFor(() => expect(handleDecision).toHaveBeenCalledWith(receipt));
    expect(confirmButton).toBeDisabled();
    expect(confirmButton).toHaveTextContent("正在确认…");
    expect(fixtures.mutate).toHaveBeenCalledTimes(1);
  });
});
