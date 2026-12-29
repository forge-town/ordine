import type { Agent } from "@repo/schemas";
import { RuntimeIcon } from "../../RuntimesPage/RuntimeIcon";

interface RuntimeCellProps {
  agent: Agent;
}

export const RuntimeCell = ({ agent }: RuntimeCellProps) => {
  if (!agent.defaultRuntime) {
    return <span className="text-sm text-muted-foreground/50">—</span>;
  }

  return (
    <div className="flex items-center gap-1.5 text-sm">
      <RuntimeIcon className="h-3.5 w-3.5 shrink-0" type={agent.defaultRuntime} />
      <span>{agent.defaultRuntime}</span>
    </div>
  );
};
