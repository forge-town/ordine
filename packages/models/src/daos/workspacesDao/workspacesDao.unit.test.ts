import { beforeEach, describe, expect, it, vi } from "vitest";
import type { DbExecutor } from "../../types";
import { createWorkspacesDao } from "./workspacesDao";

const workspace = {
  id: "workspace-1",
  name: "Ordine",
  description: "",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

const returning = vi.fn(() => Promise.resolve([workspace]));
const limit = vi.fn(() => Promise.resolve([workspace]));
const orderBy = vi.fn(() => Promise.resolve([workspace]));
const where = vi.fn(() => ({ limit, returning }));
const from = vi.fn(() => ({ orderBy, where }));
const values = vi.fn(() => ({ returning }));
const set = vi.fn(() => ({ where }));
const executor = {
  select: vi.fn(() => ({ from })),
  insert: vi.fn(() => ({ values })),
  update: vi.fn(() => ({ set })),
  delete: vi.fn(() => ({ where })),
} as unknown as DbExecutor;

const dao = createWorkspacesDao(executor);

describe("WorkspacesDao", () => {
  beforeEach(() => vi.clearAllMocks());

  it("implements the standard CRUD interface", async () => {
    await expect(dao.findMany()).resolves.toEqual([workspace]);
    await expect(dao.findById(workspace.id)).resolves.toEqual(workspace);
    await expect(dao.create({ id: workspace.id, name: workspace.name })).resolves.toEqual(
      workspace,
    );
    await expect(dao.update(workspace.id, { name: "Updated" })).resolves.toEqual(workspace);
    await expect(dao.delete(workspace.id)).resolves.toBeUndefined();

    expect(orderBy).toHaveBeenCalledOnce();
    expect(limit).toHaveBeenCalledWith(1);
    expect(set).toHaveBeenCalledWith(expect.objectContaining({ name: "Updated" }));
  });
});
