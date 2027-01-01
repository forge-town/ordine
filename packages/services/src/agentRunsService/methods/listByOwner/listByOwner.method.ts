import type { AgentRun } from "@repo/schemas";

import type { AgentRunsServiceBindings } from "../../contracts";

export const createListByOwnerMethod = (
  serviceBindings: Pick<AgentRunsServiceBindings, "runsDao" | "getPublicRun">,
) =>
  ({
    async listByOwner(ownerType: string, ownerId: string): Promise<AgentRun[]> {
      const runs = await serviceBindings.runsDao.findManyByOwner(ownerType, ownerId);

      return Promise.all(runs.map((run) => (0, serviceBindings.getPublicRun)(run)));
    },
  }).listByOwner;
