import { describe, expect, it } from "vitest";
import { createExecutionProcessLimiter } from "../../helpers/processLimiter";

describe("instance and runtime process admission", () => {
  it("limits each runtime while allowing unrelated ready work and preserving FIFO", async () => {
    const limiter = createExecutionProcessLimiter({ maxProcesses: 2, maxPerRuntime: 1 });
    const signal = new AbortController().signal;
    const firstResult = await limiter.acquire("codex", signal);
    const first = firstResult._unsafeUnwrap();
    const second = limiter.acquire("codex", signal);
    const otherResult = await limiter.acquire("python", signal);
    const other = otherResult._unsafeUnwrap();
    expect(limiter.snapshot()).toMatchObject({ active: 2, queued: 1 });
    first();
    const nextResult = await second;
    const next = nextResult._unsafeUnwrap();
    expect(limiter.snapshot()).toMatchObject({ active: 2, queued: 0 });
    next();
    next();
    other();
    expect(limiter.snapshot()).toEqual({ active: 0, queued: 0, runtimes: {} });
  });
  it("cancels queued admission without consuming a process slot", async () => {
    const limiter = createExecutionProcessLimiter({ maxProcesses: 1 });
    const releaseResult = await limiter.acquire("runtime", new AbortController().signal);
    const release = releaseResult._unsafeUnwrap();
    const controller = new AbortController();
    const queued = limiter.acquire("runtime", controller.signal);
    controller.abort();
    const queuedResult = await queued;
    expect(queuedResult._unsafeUnwrapErr().code).toBe("CANCELLED");
    release();
    expect(limiter.snapshot()).toMatchObject({ active: 0, queued: 0 });
  });
  it("refuses an unbounded admission queue and frees capacity after release", async () => {
    const limiter = createExecutionProcessLimiter({ maxProcesses: 1, maxQueued: 1 });
    const signal = new AbortController().signal;
    const releaseResult = await limiter.acquire("a", signal);
    const release = releaseResult._unsafeUnwrap();
    const queued = limiter.acquire("b", signal);
    const acquireResult = await limiter.acquire("c", signal);
    expect(acquireResult._unsafeUnwrapErr().code).toBe("PROCESS_CAPACITY_EXCEEDED");
    release();
    const queuedResult = await queued;
    queuedResult._unsafeUnwrap()();
    expect(limiter.snapshot().active).toBe(0);
  });
});
