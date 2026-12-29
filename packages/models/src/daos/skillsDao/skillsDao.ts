import { eq, desc } from "drizzle-orm";
import { skillsTable } from "@repo/db-schema";
import type { DbExecutor } from "../../types";

export class SkillsDao {
  constructor(readonly executor: DbExecutor) {}

  async findMany() {
    return this.executor.select().from(skillsTable).orderBy(desc(skillsTable.updatedAt));
  }

  async findById(id: string) {
    const rows = await this.executor
      .select()
      .from(skillsTable)
      .where(eq(skillsTable.id, id))
      .limit(1);

    return rows[0];
  }

  async findByName(name: string) {
    const rows = await this.executor
      .select()
      .from(skillsTable)
      .where(eq(skillsTable.name, name))
      .limit(1);

    return rows[0];
  }

  async create(data: typeof skillsTable.$inferInsert) {
    const now = new Date();
    const [inserted] = await this.executor
      .insert(skillsTable)
      .values({ ...data, createdAt: now, updatedAt: now })
      .returning();

    return inserted!;
  }

  async update(id: string, patch: Partial<Omit<typeof skillsTable.$inferInsert, "id">>) {
    const [updated] = await this.executor
      .update(skillsTable)
      .set({ ...patch, updatedAt: new Date() })
      .where(eq(skillsTable.id, id))
      .returning();

    return updated;
  }

  async delete(id: string) {
    await this.executor.delete(skillsTable).where(eq(skillsTable.id, id));
  }

  async seedIfEmpty() {
    // Built-in best-practice skills were removed; keep method as a no-op for caller compatibility.
  }
}

export const createSkillsDao = (executor: DbExecutor) => {
  return new SkillsDao(executor);
};
