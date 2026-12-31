import { useOptionalAgentControlStore } from "./GlobalAgentControlProvider";
import { GlobalAgentDrawerContent } from "./GlobalAgentDrawerContent";

export const GlobalAgentDrawer = () => {
  const store = useOptionalAgentControlStore();

  return store ? <GlobalAgentDrawerContent /> : null;
};
