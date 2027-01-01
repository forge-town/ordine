import type { Agent } from "@repo/schemas";
import { Badge } from "@repo/ui/badge";

interface TagsCellProps {
  agent: Agent;
}

const MAX_VISIBLE_TAGS = 2;

export const TagsCell = ({ agent }: TagsCellProps) => {
  if (agent.tags.length === 0) {
    return <span className="text-sm text-muted-foreground/50">—</span>;
  }

  const visibleTags = agent.tags.slice(0, MAX_VISIBLE_TAGS);
  const overflowCount = agent.tags.length - visibleTags.length;

  return (
    <div
      className="flex flex-nowrap items-center gap-1 overflow-hidden whitespace-nowrap"
      title={agent.tags.join("、")}
    >
      {visibleTags.map((tag) => (
        <Badge key={tag} className="max-w-[74px] shrink-0 truncate text-[10px]" variant="outline">
          {tag}
        </Badge>
      ))}
      {overflowCount > 0 ? (
        <Badge
          className="shrink-0 px-1.5 font-mono text-[10px] tabular-nums text-muted-foreground"
          variant="secondary"
        >
          +{overflowCount}
        </Badge>
      ) : null}
    </div>
  );
};
