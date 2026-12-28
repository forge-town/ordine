import { ResultAsync } from "neverthrow";
import type { createWorkspacesDao } from "@repo/models";
import { toServiceError } from "../../../serviceErrors";

export const createGetAllMethod = (workspacesDao: ReturnType<typeof createWorkspacesDao>) =>
  ({
    getAll() {
      return ResultAsync.fromPromise(workspacesDao.findMany(), (error) =>
        toServiceError(error, "Get workspaces"),
      );
    },
  }).getAll;
