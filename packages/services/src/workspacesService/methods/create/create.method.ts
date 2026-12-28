import { ResultAsync } from "neverthrow";
import type { createWorkspacesDao } from "@repo/models";
import { toServiceError } from "../../../serviceErrors";

export const createCreateMethod = (workspacesDao: ReturnType<typeof createWorkspacesDao>) =>
  ({
    create(data: Parameters<typeof workspacesDao.create>[0]) {
      return ResultAsync.fromPromise(workspacesDao.create(data), (error) =>
        toServiceError(error, "Create workspace"),
      );
    },
  }).create;
