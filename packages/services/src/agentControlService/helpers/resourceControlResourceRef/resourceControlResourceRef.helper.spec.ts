import { describe, expect, it } from "vitest";
import { resourceRef } from "./resourceControlResourceRef.helper";

describe("resourceControlResourceRef", () => {
  it("retains the Agent Control contract boundary", () => {
    expect(resourceRef("workspace", { id: "workspace-1", name: "Workspace" })).toEqual({
      type: "workspace",
      id: "workspace-1",
      label: "Workspace",
    });
  });
});
