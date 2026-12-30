import { Settings } from "lucide-react";
import { Avatar, AvatarFallback } from "@repo/ui/avatar";

export const DefaultUserFooter = ({ name }: { name: string }) => (
  <>
    <Avatar aria-hidden="true" size="sm">
      <AvatarFallback className="bg-foreground/[0.06] text-xs font-medium text-foreground/70">
        {[...name][0]?.toLocaleUpperCase()}
      </AvatarFallback>
    </Avatar>
    <span className="min-w-0 flex-1 truncate text-[13px] font-normal group-data-[state=collapsed]/sidebar:hidden">
      {name}
    </span>
    <span className="flex w-7 shrink-0 items-center justify-center group-data-[state=collapsed]/sidebar:hidden">
      <Settings aria-hidden="true" className="size-4 text-muted-foreground/80" />
    </span>
  </>
);
