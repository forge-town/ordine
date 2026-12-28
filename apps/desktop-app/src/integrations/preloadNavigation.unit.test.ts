import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { preloadNavigation } from "./preloadNavigation";

const setup = () => {
  const loadRouteChunk = vi.fn();
  const routesById = new Proxy({}, { get: (_, id) => id });
  const cancel = preloadNavigation({ loadRouteChunk, routesById } as unknown as Parameters<
    typeof preloadNavigation
  >[0]);

  return { cancel, loadRouteChunk };
};

describe("desktop navigation preloading", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.stubGlobal("requestIdleCallback", undefined);
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("defers work and keeps warming sidebar views after a chunk failure", async () => {
    const { loadRouteChunk } = setup();
    expect(loadRouteChunk).not.toHaveBeenCalled();
    loadRouteChunk.mockRejectedValueOnce(new Error("unavailable"));
    await vi.runAllTimersAsync();
    expect(loadRouteChunk.mock.calls.flat()).toEqual([
      "/pipelines",
      "/pipelines/",
      "/schedule",
      "/plugins",
      "/agents/",
      "/assistant",
      "/settings",
    ]);
  });

  it("does not queue another view if the workspace unmounts mid-load", async () => {
    const { cancel, loadRouteChunk } = setup();
    loadRouteChunk.mockImplementationOnce(cancel);
    await vi.runAllTimersAsync();
    expect(loadRouteChunk).toHaveBeenCalledOnce();
  });
});
