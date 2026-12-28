import { toPublicChangeSet } from "../../helpers/toPublicChangeSet";

import type { AgentControlServiceBindings } from "../../contracts";
export const createGetChangeSetsMethod = (
  serviceBindings: Pick<AgentControlServiceBindings, "changeSetsDao">,
) =>
  ({
    async getChangeSets(threadId: string) {
      const threadRecords = await serviceBindings.changeSetsDao.findManyByThreadId(threadId);

      return threadRecords.map(toPublicChangeSet);
    },
  }).getChangeSets;
