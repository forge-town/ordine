import { useWorkspaceScopeKey } from "../../hooks/useWorkspace";
import { JobsPageStoreProvider } from "./_store";
import { JobsPageContent } from "./JobsPageContent";

export const JobsPage = () => {
  const workspaceScope = useWorkspaceScopeKey();

  return (
    <JobsPageStoreProvider key={workspaceScope}>
      <JobsPageContent />
    </JobsPageStoreProvider>
  );
};
