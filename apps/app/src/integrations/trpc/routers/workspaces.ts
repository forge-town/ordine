import { randomUUID } from "node:crypto";
import { z } from "zod/v4";
import { CreateWorkspaceSchema, UpdateWorkspaceSchema } from "@repo/schemas";
import { publicProcedure, router } from "../init";
import { workspacesService } from "../services";
import { unwrapResult } from "./result";

const CreateWorkspaceRouteSchema = CreateWorkspaceSchema.extend({
  id: z.string().default(() => randomUUID()),
});

export const workspacesRouter = router({
  getMany: publicProcedure.query(async () => unwrapResult(await workspacesService.getAll())),

  getById: publicProcedure
    .input(z.object({ id: z.string() }))
    .query(async ({ input }) => unwrapResult(await workspacesService.getById(input.id))),

  create: publicProcedure
    .input(CreateWorkspaceRouteSchema)
    .mutation(async ({ input }) => unwrapResult(await workspacesService.create(input))),

  update: publicProcedure
    .input(z.object({ id: z.string(), patch: UpdateWorkspaceSchema }))
    .mutation(async ({ input }) =>
      unwrapResult(await workspacesService.update(input.id, input.patch)),
    ),

  delete: publicProcedure
    .input(z.object({ id: z.string() }))
    .mutation(async ({ input }) => unwrapResult(await workspacesService.delete(input.id))),
});
