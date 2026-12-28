import { cn } from "@repo/ui/lib/utils";

export const InfoField = ({
  label,
  value,
  mono,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) => (
  <div>
    <div className="text-xs text-muted-foreground">{label}</div>
    <div className={cn("mt-1 text-sm", mono ? "font-mono text-xs" : "font-medium")}>{value}</div>
  </div>
);
