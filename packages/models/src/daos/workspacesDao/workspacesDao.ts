import { desc, eq } from "drizzle-orm";
import { workspacesTable } from "@repo/db-schema";
import type { DbExecutor } from "../../types";

export class WorkspacesDao {
  constructor(readonly executor: DbExecutor) {}

  async findMany() {
    return this.executor.select().from(workspacesTable).orderBy(desc(workspacesTable.updatedAt));
  }

  async findById(id: string) {
    const rows = await this.executor
      .select()
      .from(workspacesTable)
      .where(eq(workspacesTable.id, id))
      .limit(1);

    return rows[0];
  }

  async create(data: typeof workspacesTable.$inferInsert) {
    const now = new Date();
    const [inserted] = await this.executor
      .insert(workspacesTable)
      .values({ ...data, createdAt: now, updatedAt: now })
      .returning();

    return inserted!;
  }

  async update(id: string, patch: Partial<Omit<typeof workspacesTable.$inferInsert, "id">>) {
    const [updated] = await this.executor
      .update(workspacesTable)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(workspacesTable.id, id))
      .returning();

    return updated;
  }

  async delete(id: string) {
    await this.executor.delete(workspacesTable).where(eq(workspacesTable.id, id));
  }
}

export const createWorkspacesDao = (executor: DbExecutor) => new WorkspacesDao(executor);
