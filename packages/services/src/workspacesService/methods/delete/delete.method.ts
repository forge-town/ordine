import { isForeignKeyViolation } from "../../helpers/isForeignKeyViolation";
import { ResultAsync, errAsync } from "neverthrow";
import type { createPipelinesDao, createWorkspacesDao } from "@repo/models";
import {
  ConflictError,
  type NotFoundError,
  toServiceError,
  type ServiceError,
} from "../../../serviceErrors";

import type { createGetByIdMethod } from "../getById";

export const createDeleteMethod = (
  workspacesDao: ReturnType<typeof createWorkspacesDao>,
  pipelinesDao: ReturnType<typeof createPipelinesDao>,
) =>
  ({
    delete(id: string): ResultAsync<void, NotFoundError | ConflictError | ServiceError> {
      return (this as unknown as { getById: ReturnType<typeof createGetByIdMethod> })
        .getById(id)
        .andThen(() =>
          ResultAsync.fromPromise(pipelinesDao.findMany(), (error) =>
            toServiceError(error, "List pipelines for workspace delete"),
          ),
        )
        .andThen((pipelines) => {
          if (pipelines.some((pipeline) => pipeline.workspaceId === id)) {
            return errAsync(new ConflictError(`Workspace "${id}" still has pipelines`));
          }

          return ResultAsync.fromPromise(workspacesDao.delete(id), (error) =>
            isForeignKeyViolation(error)
              ? new ConflictError(`Workspace "${id}" still has pipelines`)
              : toServiceError(error, "Delete workspace"),
          );
        });
    },
  }).delete;
