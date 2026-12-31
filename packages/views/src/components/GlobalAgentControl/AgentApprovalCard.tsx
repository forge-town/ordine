import { useEffect, useState } from "react";
import { AlertTriangle, Check, LoaderCircle, X } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import type { AgentApproval } from "@repo/schemas";
import { useAgentControl } from "./GlobalAgentControlProvider";

export const AgentApprovalCard = ({ approval }: { approval: AgentApproval }) => {
  const { i18n, t } = useTranslation();
  const approve = useAgentControl((state) => state.approve);
  const reject = useAgentControl((state) => state.rejectApproval);
  const error = useAgentControl((state) => state.error);
  const [busyAction, setBusyAction] = useState<"approve" | "reject" | null>(null);

  useEffect(() => {
    if (error) setBusyAction(null);
  }, [error]);

  const runApprove = async () => {
    if (busyAction !== null) return;
    setBusyAction("approve");
    await approve(approval.id);
  };
  const runReject = async () => {
    if (busyAction !== null) return;
    setBusyAction("reject");
    await reject(approval.id);
  };
  const handleApprove = () => void runApprove();
  const handleReject = () => void runReject();

  return (
    <article
      className="rounded-[4px] border border-warning/40 bg-warning/8 p-3 shadow-[2px_2px_0_rgb(23_25_29/8%)] dark:shadow-[2px_2px_0_rgb(0_0_0/45%)]"
      data-testid="agent-approval-card"
    >
      <div className="flex items-start gap-2">
        <AlertTriangle className="mt-0.5 size-4 shrink-0 text-warning" />
        <div className="min-w-0 flex-1">
          <p className="text-xs font-medium text-foreground">{t("agentControl.approval.title")}</p>
          <p className="mt-1 break-words text-xs text-muted-foreground">
            {approval.toolName}
            {approval.target ? ` · ${approval.target.label ?? approval.target.id}` : ""}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            {t("agentControl.approval.expires", {
              time: new Date(approval.expiresAt).toLocaleTimeString(i18n.resolvedLanguage),
            })}
          </p>
          <div className="mt-3 flex gap-2">
            <Button
              className="rounded-[3px] transition-colors"
              disabled={busyAction !== null}
              size="sm"
              type="button"
              onClick={handleApprove}
            >
              {busyAction === "approve" ? (
                <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" />
              ) : (
                <Check />
              )}
              {t("agentControl.approval.confirm")}
            </Button>
            <Button
              className="rounded-[3px] transition-colors"
              disabled={busyAction !== null}
              size="sm"
              type="button"
              variant="outline"
              onClick={handleReject}
            >
              {busyAction === "reject" ? (
                <LoaderCircle className="size-3.5 animate-spin motion-reduce:animate-none" />
              ) : (
                <X />
              )}
              {t("agentControl.approval.reject")}
            </Button>
          </div>
        </div>
      </div>
    </article>
  );
};
