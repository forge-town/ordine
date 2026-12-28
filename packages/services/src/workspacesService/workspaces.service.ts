import { createPipelinesDao, createWorkspacesDao, type DbConnection } from "@repo/models";

import {
  createGetAllMethod,
  createGetByIdMethod,
  createCreateMethod,
  createUpdateMethod,
  createDeleteMethod,
} from "./methods";

export const createWorkspacesService = (db: DbConnection) => {
  const workspacesDao = createWorkspacesDao(db);
  const pipelinesDao = createPipelinesDao(db);

  return {
    getAll: createGetAllMethod(workspacesDao),
    getById: createGetByIdMethod(workspacesDao),
    create: createCreateMethod(workspacesDao),
    update: createUpdateMethod(workspacesDao),
    delete: createDeleteMethod(workspacesDao, pipelinesDao),
  };
};
