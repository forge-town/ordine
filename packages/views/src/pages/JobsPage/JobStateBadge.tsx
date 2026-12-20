import { useTranslation } from "react-i18next";
import type { ExecutionJobState } from "@repo/schemas";
import { Badge } from "@repo/ui/badge";
import { jobLabels } from "../ExecutionWorkspacePage/useJobData";

export const JobStateBadge = ({ state }: { state: ExecutionJobState }) => {
  const { t } = useTranslation();

  return (
    <Badge
      title={state}
      variant={["failed", "timed_out", "interrupted"].includes(state) ? "destructive" : "secondary"}
    >
      {t("executionUi.jobState." + state, { defaultValue: jobLabels[state] }) ?? state}
    </Badge>
  );
};
