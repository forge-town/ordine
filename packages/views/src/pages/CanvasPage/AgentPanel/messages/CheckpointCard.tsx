import { Flag, Pause, Play, SquareArrowOutUpRight } from "lucide-react";
import { useTranslation } from "react-i18next";
import { Button } from "@repo/ui/button";
import { Icon } from "../../../../components/primitives";

export type CheckpointCardProps = {
  isWaiting: boolean;
  nodeLabel?: string;
  onPause: () => void;
  onResume: () => void;
  /** N17-03c：等待审核时直达该节点的配置/审核面板。 */
  onReview?: () => void;
};

/** Minimal run-control row — status line + two small inline buttons. */
export const CheckpointCard = ({
  isWaiting,
  nodeLabel,
  onPause,
  onResume,
  onReview,
}: CheckpointCardProps) => {
  const { t } = useTranslation();

  const handlePause = onPause;
  const handleResume = onResume;
  const handleReview = onReview;

  return (
    <div className="space-y-1.5" data-testid="agent-checkpoint">
      <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
        <Icon className={isWaiting ? "text-foreground" : undefined} icon={Flag} size={11} />
        <span className="truncate">
          {isWaiting
            ? t("canvas.agentPanel.checkpoint.waiting", {
                node: nodeLabel ?? t("canvas.agentPanel.checkpoint.nextNode"),
              })
            : t("canvas.agentPanel.checkpoint.controls")}
        </span>
      </div>
      <div className="flex items-center gap-1.5">
        <Button
          className="h-6 rounded-lg px-2 text-[11px]"
          data-testid="agent-checkpoint-pause"
          disabled={isWaiting}
          size="sm"
          type="button"
          variant="outline"
          onClick={handlePause}
        >
          <Pause className="size-3" />
          {t("canvas.agentPanel.checkpoint.pause")}
        </Button>
        <Button
          className="h-6 rounded-lg px-2 text-[11px]"
          data-testid="agent-checkpoint-resume"
          disabled={!isWaiting}
          size="sm"
          type="button"
          onClick={handleResume}
        >
          <Play className="size-3 fill-current" />
          {t("canvas.agentPanel.checkpoint.resume")}
        </Button>
        {isWaiting && onReview ? (
          <Button
            className="h-6 rounded-lg px-2 text-[11px]"
            data-testid="agent-checkpoint-review"
            size="sm"
            type="button"
            variant="outline"
            onClick={handleReview}
          >
            <SquareArrowOutUpRight className="size-3" />
            {t("canvas.agentPanel.checkpoint.review")}
          </Button>
        ) : null}
      </div>
    </div>
  );
};
