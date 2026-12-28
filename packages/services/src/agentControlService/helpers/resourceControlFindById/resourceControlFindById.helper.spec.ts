import { describe, expect, it, vi } from "vitest";
import { createResourceControlFindByIdHelper } from "./resourceControlFindById.helper";

describe("resourceControlFindById", () => {
  it("retains the Agent Control contract boundary", async () => {
    expect(
      await createResourceControlFindByIdHelper({
        daos: { workspace: { findById: vi.fn().mockResolvedValue(undefined) } },
      } as never)("workspace", "missing"),
    ).toBeNull();
  });
});
