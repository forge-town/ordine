import { sql } from "drizzle-orm";
import { timestamp, text, index, pgTable, jsonb } from "drizzle-orm/pg-core";
import type { OperationConfigInput, ObjectNodeType } from "@repo/schemas";

import { workspacesTable } from "./workspaces_table";

export const operationsTable = pgTable(
  "operations",
  {
    id: text("id").primaryKey(),
    workspaceId: text("workspace_id")
      .notNull()
      .default("default")
      .references(() => workspacesTable.id),
    name: text("name").notNull(),
    description: text("description"),
    config: jsonb("config").$type<OperationConfigInput>().notNull().default({}),
    acceptedObjectTypes: jsonb("accepted_object_types")
      .$type<ObjectNodeType[]>()
      .notNull()
      .default(sql`'["file","folder","github-project"]'::jsonb`),
    sourceSkillId: text("source_skill_id"),
    createdAt: timestamp("created_at").notNull().defaultNow(),
    updatedAt: timestamp("updated_at").notNull().defaultNow(),
  },
  (table) => [index("operations_workspace_id_idx").on(table.workspaceId)],
);
export type OperationRecord = typeof operationsTable.$inferSelect;
