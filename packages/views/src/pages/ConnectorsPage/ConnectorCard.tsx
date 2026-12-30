import { CheckCircle2, Link2, Settings2 } from "lucide-react";
import type { Connector } from "@repo/schemas";
import { Button } from "@repo/ui/button";
import { surfaceCardVariants } from "@repo/ui/card";
import { cn } from "@repo/ui/lib/utils";
import { Tag } from "../../components/primitives";
import type { BuiltinConnectorDefinition } from "./connectorCatalog";

export type ConnectorCardProps = {
  definition: BuiltinConnectorDefinition;
  connector: Connector | null;
  onConfigure: (definition: BuiltinConnectorDefinition, connector: Connector | null) => void;
};

export const ConnectorCard = ({ definition, connector, onConfigure }: ConnectorCardProps) => {
  const Icon = definition.icon;
  const isConnected = connector?.status === "connected";
  const isError = connector?.status === "error";
  const handleConfigureClick = () => onConfigure(definition, connector);

  return (
    <article
      className={cn(
        surfaceCardVariants({ interactive: true }),
        "group flex min-h-[196px] flex-col rounded-xl p-4 transition-colors",
        isConnected && "border-emerald-500/25 bg-surface",
      )}
      data-testid={`connector-card-${definition.id}`}
    >
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-2/85 ring-1 ring-border/80">
          <Icon className={cn("size-5", definition.iconClassName)} />
        </span>

        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2">
            <h3 className="truncate text-sm font-semibold tracking-tight text-foreground">
              {definition.name}
            </h3>
            {isConnected ? (
              <span
                className="inline-flex shrink-0 items-center gap-1 rounded-full border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 text-[10.5px] font-medium text-emerald-700 dark:text-emerald-300"
                data-testid={`connector-status-${definition.id}`}
              >
                <CheckCircle2 className="size-3" />
                已连接
              </span>
            ) : isError ? (
              <span
                className="inline-flex shrink-0 items-center rounded-full border border-destructive/25 bg-destructive/10 px-2 py-0.5 text-[10.5px] font-medium text-destructive"
                data-testid={`connector-status-${definition.id}`}
              >
                连接异常
              </span>
            ) : (
              <span
                className="inline-flex shrink-0 items-center rounded-full border border-border bg-surface-2/70 px-2 py-0.5 text-[10.5px] font-medium text-muted-foreground"
                data-testid={`connector-status-${definition.id}`}
              >
                未连接
              </span>
            )}
          </div>
          <div className="mt-0.5 text-[11px] text-muted-foreground">{definition.categoryLabel}</div>
        </div>
      </div>

      <p className="mt-3 line-clamp-2 text-xs leading-relaxed text-muted-foreground">
        {definition.description}
      </p>

      <div className="mt-3 flex flex-wrap gap-1.5">
        {definition.capabilities.map((capability) => (
          <Tag key={capability}>{capability}</Tag>
        ))}
      </div>

      <div className="mt-auto flex items-center justify-end border-t border-border/70 pt-3">
        <Button
          className="h-7 gap-1.5 px-3 text-xs"
          data-testid={`connector-action-${definition.id}`}
          size="sm"
          type="button"
          variant={isConnected ? "outline" : "default"}
          onClick={handleConfigureClick}
        >
          {isConnected ? (
            <>
              <Settings2 className="size-3.5" />
              管理
            </>
          ) : (
            <>
              <Link2 className="size-3.5" />
              连接
            </>
          )}
        </Button>
      </div>
    </article>
  );
};
