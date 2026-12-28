export const isCanvasChangeSetVisible = (status: string) =>
  status === "drafting" || status === "ready" || status === "conflicted";
