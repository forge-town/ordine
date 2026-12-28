import type { createOperationsDao } from "@repo/models";
import { mapWithMeta } from "@repo/schemas";

export const createGetAllMethod =
  (dao: ReturnType<typeof createOperationsDao>) => async (workspaceId?: string) =>
    mapWithMeta(await dao.findMany(workspaceId));
