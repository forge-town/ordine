import { useWorkspaceId } from "../../hooks/useWorkspace";
import { JobsPageStoreProvider } from "./_store";
import { JobsPageContent } from "./JobsPageContent";

export const JobsPage = () => {
  const workspace = useWorkspaceId();

  return (
    <JobsPageStoreProvider key={workspace}>
      <JobsPageContent />
    </JobsPageStoreProvider>
  );
};
