ALTER TABLE "projects" RENAME TO "workspaces";--> statement-breakpoint
ALTER TABLE "pipelines" RENAME COLUMN "project_id" TO "workspace_id";--> statement-breakpoint
ALTER TABLE "jobs" RENAME COLUMN "project_id" TO "workspace_id";--> statement-breakpoint
ALTER INDEX IF EXISTS "jobs_project_id_idx" RENAME TO "jobs_workspace_id_idx";--> statement-breakpoint
INSERT INTO "workspaces" ("id","name") VALUES ('default','Default');--> statement-breakpoint
UPDATE "pipelines" SET "workspace_id" = 'default' WHERE "workspace_id" IS NULL;--> statement-breakpoint
ALTER TABLE "pipelines" ALTER COLUMN "workspace_id" SET DEFAULT 'default', ALTER COLUMN "workspace_id" SET NOT NULL;--> statement-breakpoint
ALTER TABLE "operations" ADD COLUMN "workspace_id" text NOT NULL DEFAULT 'default' REFERENCES "workspaces"("id");--> statement-breakpoint
CREATE INDEX "operations_workspace_id_idx" ON "operations" ("workspace_id");--> statement-breakpoint
CREATE INDEX "pipelines_workspace_id_idx" ON "pipelines" ("workspace_id");
