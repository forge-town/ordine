import { useList } from "@refinedev/core";
import type { Agent } from "@repo/schemas";
import { ResourceName } from "../../../constants";

export const useSelectableAgents = (): Agent[] => {
  const { result } = useList<Agent>({
    resource: ResourceName.agents,
    queryOptions: { retry: false },
  });

  return result.data;
};
