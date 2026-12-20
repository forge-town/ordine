import { browserStorage } from "@repo/ui/lib/browserStorage";
import { useNavigate } from "@tanstack/react-router";
import { useStore } from "zustand";
import { AppSidebar as SharedAppSidebar } from "@repo/views/AppSidebar";
import { useSidebarStore } from "@repo/views/store/sidebarStore";
import { HOME_PIPELINE_AGENT_SESSION_KEY } from "@repo/views/PipelineCreationWorkspace";
import { WebUserFooter } from "./WebUserFooter";

export const AppSidebar = () => {
  const navigate = useNavigate();
  const store = useSidebarStore();
  const handleNewPipelineWorkspaceReset = useStore(
    store,
    (state) => state.handleNewPipelineWorkspaceReset,
  );
  const handleNewPipeline = () => {
    browserStorage.removeItem(HOME_PIPELINE_AGENT_SESSION_KEY);
    handleNewPipelineWorkspaceReset();
    void navigate({ to: "/" });
  };

  return <SharedAppSidebar footer={<WebUserFooter />} onNewPipeline={handleNewPipeline} />;
};
