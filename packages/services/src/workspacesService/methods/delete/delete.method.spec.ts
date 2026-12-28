import { beforeEach, describe, expect, it, vi } from "vitest";
const workspace = { id: "workspace-1", name: "Report" };
const findById = vi.fn();
const findPipelines = vi.fn();
const deleteWorkspace = vi.fn();
vi.mock("@repo/models", () => ({
  createWorkspacesDao: () => ({ findById, delete: deleteWorkspace }),
  createPipelinesDao: () => ({ findMany: findPipelines }),
}));
import { createWorkspacesService } from "../../workspaces.service";
describe("delete", () => {
  beforeEach(() => {
    vi.resetAllMocks();
    findById.mockResolvedValue(workspace);
    findPipelines.mockResolvedValue([]);
    deleteWorkspace.mockResolvedValue(undefined);
  });
  it("deletes an existing unreferenced workspace successfully", async () => {
    const result = await createWorkspacesService({} as never).delete("workspace-1");
    expect(result.isOk()).toBe(true);
    expect(result._unsafeUnwrap()).toBeUndefined();
  });
  it("reports an unknown workspace without deleting", async () => {
    findById.mockResolvedValueOnce(undefined);
    const result = await createWorkspacesService({} as never).delete("workspace-1");
    expect(result._unsafeUnwrapErr()).toMatchObject({
      name: "NotFoundError",
      resource: "Workspace",
      id: "workspace-1",
    });
    expect(deleteWorkspace).not.toHaveBeenCalled();
    expect(findPipelines).not.toHaveBeenCalled();
  });
  it("protects a workspace referenced by a saved pipeline", async () => {
    findPipelines.mockResolvedValueOnce([{ id: "pipeline-1", workspaceId: "workspace-1" }]);
    const result = await createWorkspacesService({} as never).delete("workspace-1");
    expect(result._unsafeUnwrapErr()).toMatchObject({
      name: "ConflictError",
      message: 'Workspace "workspace-1" still has pipelines',
    });
    expect(deleteWorkspace).not.toHaveBeenCalled();
  });
  it("maps a concurrent foreign-key violation to a conflict", async () => {
    deleteWorkspace.mockRejectedValueOnce({ code: "23503" });
    const result = await createWorkspacesService({} as never).delete("workspace-1");
    expect(result._unsafeUnwrapErr()).toMatchObject({
      name: "ConflictError",
      message: 'Workspace "workspace-1" still has pipelines',
    });
  });
  it("retains the cause of other persistence failures", async () => {
    const cause = new Error("storage unavailable");
    deleteWorkspace.mockRejectedValueOnce(cause);
    const result = await createWorkspacesService({} as never).delete("workspace-1");
    expect(result._unsafeUnwrapErr()).toMatchObject({ name: "ServiceError", cause });
  });
});
