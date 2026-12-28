import { activeWorkspaceId } from "../../hooks/useWorkspace";
export const pipelineCreationSessionKey = () =>
  "ordine.pipeline-agent.current-session-id." + activeWorkspaceId();
