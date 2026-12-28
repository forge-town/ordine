import { toPublicApproval } from "../../helpers/toPublicApproval";

import type { AgentControlServiceBindings } from "../../contracts";
export const createGetApprovalsMethod = (
  serviceBindings: Pick<AgentControlServiceBindings, "approvalsDao">,
) =>
  ({
    async getApprovals(threadId: string) {
      await serviceBindings.approvalsDao.expirePending(new Date());

      const threadRecords = await serviceBindings.approvalsDao.findManyByThreadId(threadId);

      return threadRecords.map(toPublicApproval);
    },
  }).getApprovals;
