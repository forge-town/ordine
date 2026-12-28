import { describe, expect, it, vi } from "vitest";
import { createResourceControlListHelper } from "./resourceControlList.helper";

describe("resourceControlList", () => {
  it("retains the Agent Control contract boundary", async () => {
    const result = await createResourceControlListHelper({
      daos: { workspace: { findMany: vi.fn().mockResolvedValue([{ id: "workspace-1" }]) } },
    } as never)("workspace");
    expect(result).toEqual([{ id: "workspace-1" }]);
  });
});
