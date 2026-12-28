export interface AgentPanelProps {
  onGeneratedPipeline?: (pipelineId: string) => Promise<void> | void;
}
