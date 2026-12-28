import { ResultAsync, errAsync, okAsync } from "neverthrow";
import type { createWorkspacesDao } from "@repo/models";
import { NotFoundError, toServiceError } from "../../../serviceErrors";

export const createUpdateMethod = (workspacesDao: ReturnType<typeof createWorkspacesDao>) =>
  ({
    update(id: string, patch: Parameters<typeof workspacesDao.update>[1]) {
      return ResultAsync.fromPromise(workspacesDao.update(id, patch), (error) =>
        toServiceError(error, "Update workspace"),
      ).andThen((workspace) =>
        workspace ? okAsync(workspace) : errAsync(new NotFoundError("Workspace", id)),
      );
    },
  }).update;
