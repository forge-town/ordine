import { useWorkspaceScopeKey } from "../../hooks/useWorkspace";
import { PipelinesPageStoreProvider } from "./_store";
import { PipelinesPageContent } from "./PipelinesPageContent";

export const PipelinesPage = () => {
  const workspaceScope = useWorkspaceScopeKey();

  return (
    <PipelinesPageStoreProvider key={workspaceScope}>
      <PipelinesPageContent />
    </PipelinesPageStoreProvider>
  );
};
