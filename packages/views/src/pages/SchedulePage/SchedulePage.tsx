import { useWorkspaceScopeKey } from "../../hooks/useWorkspace";
import { SchedulePageContent } from "./SchedulePageContent";

export const SchedulePage = () => {
  return <SchedulePageContent key={useWorkspaceScopeKey()} />;
};
