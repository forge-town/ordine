import { sessionStore } from "@repo/ui/lib/browserStorage";
import { Result } from "neverthrow";

const EDIT_SESSION_KEY_PREFIX = "ordine.canvasAgentEditSession.";

type StoredEditSession = {
  graphSignature: string;
  sessionId: string;
};

const storageKey = (pipelineId: string) => `${EDIT_SESSION_KEY_PREFIX}${pipelineId}`;

export const saveEditSession = (pipelineId: string, session: StoredEditSession) => {
  sessionStore.setItem(storageKey(pipelineId), JSON.stringify(session));
};

export const loadEditSession = (pipelineId: string): StoredEditSession | null => {
  const raw = sessionStore.getItem(storageKey(pipelineId));
  if (!raw) return null;

  const parsed = Result.fromThrowable(
    () => JSON.parse(raw) as Partial<StoredEditSession> | null,
    () => null,
  )().unwrapOr(null);
  if (typeof parsed?.graphSignature !== "string" || typeof parsed.sessionId !== "string") {
    return null;
  }

  return { graphSignature: parsed.graphSignature, sessionId: parsed.sessionId };
};

export const clearEditSession = (pipelineId: string) => {
  sessionStore.removeItem(storageKey(pipelineId));
};
