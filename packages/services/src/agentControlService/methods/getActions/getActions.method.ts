import { toPublicAction } from "../../helpers/toPublicAction";

import type { AgentControlServiceBindings } from "../../contracts";
export const createGetActionsMethod = (
  serviceBindings: Pick<AgentControlServiceBindings, "actionsDao">,
) =>
  ({
    async getActions(threadId: string) {
      const threadRecords = await serviceBindings.actionsDao.findManyByThreadId(threadId);

      return threadRecords.map(toPublicAction);
    },
  }).getActions;
