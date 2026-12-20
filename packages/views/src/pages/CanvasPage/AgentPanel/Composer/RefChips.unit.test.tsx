import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { WorkspaceCanvasRef } from "@repo/schemas";
import { RefChips } from "./RefChips";

const ref: WorkspaceCanvasRef = {
  baseId: "review-node",
  id: "review-node",
  kind: "operation",
  label: "Review",
  path: [],
  type: "node",
};

describe("RefChips", () => {
  it("focuses the exact Canvas ref on click", async () => {
    const user = userEvent.setup();
    const handleFocusRef = vi.fn();
    render(<RefChips refs={[ref]} onFocusRef={handleFocusRef} />);

    await user.click(screen.getByTestId("ref-chip-review-node"));

    expect(handleFocusRef).toHaveBeenCalledWith(ref);
  });

  it("removes a ref without also focusing it", async () => {
    const user = userEvent.setup();
    const handleFocusRef = vi.fn();
    const handleRemoveRef = vi.fn();
    render(<RefChips refs={[ref]} onFocusRef={handleFocusRef} onRemoveRef={handleRemoveRef} />);

    await user.click(screen.getByTestId("ref-chip-remove-review-node"));

    expect(handleRemoveRef).toHaveBeenCalledWith("review-node");
    expect(handleFocusRef).not.toHaveBeenCalled();
  });
});
