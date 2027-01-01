import type { Agent } from "@repo/schemas";
import { RuntimeIcon } from "../../RuntimesPage/RuntimeIcon";
import { getRuntimeDisplayMeta } from "../AgentFormDialog/runtimeDisplayMeta";

interface RuntimeCellProps {
  agent: Agent;
}

export const RuntimeCell = ({ agent }: RuntimeCellProps) => {
  if (!agent.defaultRuntime) {
    return <span className="text-sm text-muted-foreground/50">—</span>;
  }

  const meta = getRuntimeDisplayMeta(agent.defaultRuntime);

  return (
    <div className="inline-flex max-w-full items-center gap-1.5 whitespace-nowrap text-sm">
      <RuntimeIcon className="h-3.5 w-3.5 shrink-0" type={agent.defaultRuntime} />
      <span className="truncate">{meta.label}</span>
    </div>
  );
};
