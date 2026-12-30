import { RuntimesPageStoreProvider } from "./_store";
import { RuntimesPageContent, type RuntimesPageContentProps } from "./RuntimesPageContent";

export const RuntimesPage = ({
  onConfigureRuntime: handleConfigureRuntime,
}: RuntimesPageContentProps = {}) => {
  return (
    <RuntimesPageStoreProvider>
      <RuntimesPageContent onConfigureRuntime={handleConfigureRuntime} />
    </RuntimesPageStoreProvider>
  );
};
