import type { Agent } from "@repo/schemas";
import { AgentAvatar } from "../../../components/AgentAvatar";

interface AgentNameCellProps {
  agent: Agent;
}

export const AgentNameCell = ({ agent }: AgentNameCellProps) => (
  <div className="flex min-w-0 items-center gap-3">
    <AgentAvatar avatar={agent.avatar} name={agent.name} seed={agent.id} size="md" />
    <div className="min-w-0 flex-1">
      <div className="truncate whitespace-nowrap text-sm font-medium" title={agent.name}>
        {agent.name}
      </div>
      {agent.description ? (
        <div
          className="truncate whitespace-nowrap text-xs text-muted-foreground"
          title={agent.description}
        >
          {agent.description}
        </div>
      ) : null}
    </div>
  </div>
);
