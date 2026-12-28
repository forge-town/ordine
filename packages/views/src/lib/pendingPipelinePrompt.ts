import { sessionStore } from "@repo/ui/lib/browserStorage";
import { Result } from "neverthrow";
import type { AgentExecutionChoice } from "@repo/schemas";

const PENDING_PIPELINE_PROMPT_KEY = "ordine.pendingPipelinePrompt";

export interface PendingPipelinePrompt {
  prompt: string;
  pipelineId?: string;
  runtimeId?: string;
  model?: string;
  reasoningEffort?: string;
  speed?: string;
  firstOutputTimeoutSeconds?: number;
}

/**
 * 首页首条消息跳转画布前，把 prompt/runtime 暂存到 sessionStorage；
 * 仅目标画布可消费该消息，避免页面初始化期间交给上一张画布。
 * 一次性语义:take 即删。
 */
// Keep a single tab-local handoff during SPA navigation when storage is denied.
const pending: { value: string | null } = { value: null };
const readPending = () => pending.value ?? sessionStore.getItem(PENDING_PIPELINE_PROMPT_KEY);
export const hasPendingPipelinePrompt = (): boolean => readPending() !== null;

export const savePendingPipelinePrompt = (
  prompt: string,
  executionChoice?: AgentExecutionChoice | null,
  pipelineId?: string,
) => {
  if (typeof document === "undefined") return;
  const value = JSON.stringify({
    prompt,
    pipelineId,
    ...(executionChoice
      ? {
          runtimeId: executionChoice.runtimeConfigId,
          ...(executionChoice.model ? { model: executionChoice.model } : {}),
          ...(executionChoice.reasoningEffort
            ? { reasoningEffort: executionChoice.reasoningEffort }
            : {}),
          ...(executionChoice.speed ? { speed: executionChoice.speed } : {}),
          ...(executionChoice.firstOutputTimeoutSeconds === undefined
            ? {}
            : { firstOutputTimeoutSeconds: executionChoice.firstOutputTimeoutSeconds }),
        }
      : {}),
  } satisfies PendingPipelinePrompt);
  pending.value = sessionStore.setItem(PENDING_PIPELINE_PROMPT_KEY, value) ? null : value;
  if (pending.value) sessionStore.removeItem(PENDING_PIPELINE_PROMPT_KEY);
};

export const takePendingPipelinePrompt = (
  pipelineId?: string | null,
): PendingPipelinePrompt | null => {
  const stored = readPending();
  if (!stored) return null;

  const parsedResult = Result.fromThrowable(
    (value: string) => JSON.parse(value) as Partial<PendingPipelinePrompt> | null,
    () => undefined,
  )(stored);
  // Older versions stored raw text, then JSON without a pipeline identifier.
  const parsed = parsedResult.isOk() ? parsedResult.value : { prompt: stored };
  if (parsed?.pipelineId && parsed.pipelineId !== pipelineId) return null;
  if (!pending.value && !sessionStore.removeItem(PENDING_PIPELINE_PROMPT_KEY)) return null;
  pending.value = null;
  if (!parsed) return null;
  if (typeof parsed.prompt === "string" && parsed.prompt.trim().length > 0) {
    return {
      prompt: parsed.prompt,
      ...(typeof parsed.runtimeId === "string" && parsed.runtimeId.length > 0
        ? { runtimeId: parsed.runtimeId }
        : {}),
      ...(typeof parsed.model === "string" && parsed.model.length > 0
        ? { model: parsed.model }
        : {}),
      ...(typeof parsed.reasoningEffort === "string" && parsed.reasoningEffort.length > 0
        ? { reasoningEffort: parsed.reasoningEffort }
        : {}),
      ...(typeof parsed.speed === "string" && parsed.speed.length > 0
        ? { speed: parsed.speed }
        : {}),
      ...(typeof parsed.firstOutputTimeoutSeconds === "number"
        ? { firstOutputTimeoutSeconds: parsed.firstOutputTimeoutSeconds }
        : {}),
    };
  }

  return null;
};
