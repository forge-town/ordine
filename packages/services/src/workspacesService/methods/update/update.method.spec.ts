import { describe, expect, it, vi } from "vitest";
const storedWorkspace = {
  id: "workspace-1",
  name: "Report",
  description: "Weekly work",
  createdAt: new Date(0),
  updatedAt: new Date(0),
};
const operation = vi.fn().mockResolvedValue(storedWorkspace);
vi.mock("@repo/models", () => ({
  createWorkspacesDao: () => ({ update: operation }),
  createPipelinesDao: () => ({}),
}));
import { createWorkspacesService } from "../../workspaces.service";
describe("update", () => {
  it("returns the persisted workspace shape in an Ok result", async () => {
    const result = await createWorkspacesService({} as never).update("workspace-1", {
      name: "Updated report",
    });
    expect(result.isOk()).toBe(true);
    expect(result._unsafeUnwrap()).toEqual(storedWorkspace);
  });
  it("maps persistence failures to ServiceError with the original cause", async () => {
    const error = new Error("storage unavailable");
    operation.mockRejectedValueOnce(error);
    const result = await createWorkspacesService({} as never).update("workspace-1", {
      name: "Updated report",
    });
    expect(result.isErr()).toBe(true);
    expect(result._unsafeUnwrapErr()).toMatchObject({ name: "ServiceError", cause: error });
  });
  it("returns NotFoundError for an absent workspace", async () => {
    operation.mockResolvedValueOnce(undefined);
    const result = await createWorkspacesService({} as never).update("workspace-1", {
      name: "Updated report",
    });
    expect(result.isErr()).toBe(true);
    expect(result._unsafeUnwrapErr()).toMatchObject({
      name: "NotFoundError",
      resource: "Workspace",
      id: "workspace-1",
    });
  });
});
