ALTER TABLE "pipeline_agent_sessions" ADD COLUMN "workspace_id" text NOT NULL DEFAULT 'default' REFERENCES "workspaces"("id");
