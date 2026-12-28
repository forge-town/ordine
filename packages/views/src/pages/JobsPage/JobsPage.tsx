import { useWorkspaceId } from "../../hooks/useWorkspace";
import { JobsPageStoreProvider } from "./_store";
import { JobsPageContent } from "./JobsPageContent";

export const JobsPage = () => {
  return (
    <JobsPageStoreProvider key={useWorkspaceId()}>
      <JobsPageContent />
    </JobsPageStoreProvider>
  );
};
