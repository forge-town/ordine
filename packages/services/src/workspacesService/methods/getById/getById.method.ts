import { ResultAsync, errAsync, okAsync } from "neverthrow";
import type { createWorkspacesDao } from "@repo/models";
import { NotFoundError, toServiceError } from "../../../serviceErrors";

export const createGetByIdMethod = (workspacesDao: ReturnType<typeof createWorkspacesDao>) =>
  ({
    getById(id: string) {
      return ResultAsync.fromPromise(workspacesDao.findById(id), (error) =>
        toServiceError(error, "Get workspace"),
      ).andThen((workspace) =>
        workspace ? okAsync(workspace) : errAsync(new NotFoundError("Workspace", id)),
      );
    },
  }).getById;
