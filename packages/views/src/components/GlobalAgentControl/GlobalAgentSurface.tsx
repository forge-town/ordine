import { useOptionalAgentControlStore } from "./GlobalAgentControlProvider";
import { GlobalAgentSurfaceContent } from "./GlobalAgentSurfaceContent";

export const GlobalAgentSurface = () => {
  const store = useOptionalAgentControlStore();

  return store ? <GlobalAgentSurfaceContent /> : null;
};
