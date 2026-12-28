import { Settings } from "lucide-react";
import { Avatar, AvatarFallback } from "@repo/ui/avatar";

export const DefaultUserFooter = ({ name }: { name: string }) => (
  <>
    <Avatar aria-hidden="true" size="sm">
      <AvatarFallback className="bg-sidebar-foreground/10 font-medium text-sidebar-foreground">
        {[...name][0]?.toLocaleUpperCase()}
      </AvatarFallback>
    </Avatar>
    <span className="min-w-0 flex-1 truncate text-[13px] font-medium group-data-[state=collapsed]/sidebar:hidden">
      {name}
    </span>
    <Settings
      aria-hidden="true"
      className="text-muted-foreground group-data-[state=collapsed]/sidebar:hidden"
    />
  </>
);
