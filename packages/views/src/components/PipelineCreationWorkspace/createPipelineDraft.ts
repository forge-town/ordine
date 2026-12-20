import type { DataProvider } from "@refinedev/core";
import type { PipelineData } from "@repo/schemas";
import { ResultAsync } from "neverthrow";
import { ResourceName } from "../../constants";

interface DraftOptions {
  provider: DataProvider;
  description: string;
  name: string;
  projectId: string | null;
}

export const createPipelineDraft = ({ provider, name, description, projectId }: DraftOptions) => {
  const now = new Date();
  const draft: PipelineData = {
    id: `pipeline-${crypto.randomUUID()}`,
    name,
    description,
    sharedContext: "",
    tags: [],
    createdAt: now,
    updatedAt: now,
    timeoutMs: null,
    status: "draft",
    version: 1,
    nodes: [],
    edges: [],
  };

  return ResultAsync.fromPromise(
    provider.create<PipelineData>({
      resource: ResourceName.pipelines,
      variables: projectId ? { ...draft, projectId } : draft,
    }),
    (error) => (error instanceof Error ? error : new Error(String(error))),
  ).map(({ data }) => data.id);
};
