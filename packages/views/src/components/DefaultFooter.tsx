import { SidebarMenu, SidebarMenuItem } from "@repo/ui/sidebar";
import { DefaultUserFooter } from "./ProjectSwitcher";

export const DefaultFooter = () => (
  <SidebarMenu>
    <SidebarMenuItem>
      <div className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm">
        <DefaultUserFooter />
      </div>
    </SidebarMenuItem>
  </SidebarMenu>
);
