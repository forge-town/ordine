import { describe, expect, it, vi } from "vitest";
const storedWorkspace = {
  id: "workspace-1",
  name: "Report",
  description: "Weekly work",
  createdAt: new Date(0),
  updatedAt: new Date(0),
};
const operation = vi.fn().mockResolvedValue([storedWorkspace]);
vi.mock("@repo/models", () => ({
  createWorkspacesDao: () => ({ findMany: operation }),
  createPipelinesDao: () => ({}),
}));
import { createWorkspacesService } from "../../workspaces.service";
describe("getAll", () => {
  it("returns the persisted workspace shape in an Ok result", async () => {
    const result = await createWorkspacesService({} as never).getAll();
    expect(result.isOk()).toBe(true);
    expect(result._unsafeUnwrap()).toEqual([storedWorkspace]);
  });
  it("maps persistence failures to ServiceError with the original cause", async () => {
    const error = new Error("storage unavailable");
    operation.mockRejectedValueOnce(error);
    const result = await createWorkspacesService({} as never).getAll();
    expect(result.isErr()).toBe(true);
    expect(result._unsafeUnwrapErr()).toMatchObject({ name: "ServiceError", cause: error });
  });
});
