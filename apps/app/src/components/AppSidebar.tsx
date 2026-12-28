import { useStore } from "zustand";
import { AppSidebar as SharedAppSidebar } from "@repo/views/AppSidebar";
import { useSidebarStore } from "@repo/views/store/sidebarStore";
import { WebUserFooter } from "./WebUserFooter";

export const AppSidebar = () => {
  const store = useSidebarStore();
  const handleNewPipeline = useStore(store, (state) => state.handleNewPipelineButtonClick);

  return <SharedAppSidebar footer={<WebUserFooter />} onNewPipeline={handleNewPipeline} />;
};
