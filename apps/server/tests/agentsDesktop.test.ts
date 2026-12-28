import { beforeEach, describe, expect, it, vi } from "vitest";
import { agentsRoutes } from "../src/routes/agents";

const env = vi.hoisted(() => ({
  DESKTOP_MODE: true,
  DESKTOP_AUTH_TOKEN: "d".repeat(32),
  ORDINE_AGENT_API_TOKEN: "a".repeat(32),
}));
const getAll = vi.hoisted(() => vi.fn().mockResolvedValue([]));

vi.mock("../src/integrations/env", () => ({ getEnv: () => env }));
vi.mock("../src/services", () => ({ agentsService: { getAll } }));

describe("agent list credentials", () => {
  beforeEach(() => {
    getAll.mockClear();
    env.DESKTOP_MODE = true;
  });

  it("uses the desktop app credential for desktop management", async () => {
    const result = await agentsRoutes.request("/", {
      headers: { "X-Desktop-Token": env.DESKTOP_AUTH_TOKEN },
    });
    expect(result.status).toBe(200);
    expect(await result.json()).toEqual([]);
    expect(getAll).toHaveBeenCalledOnce();
  });

  it("rejects missing, wrong and agent-only desktop requests", async () => {
    for (const headers of [
      new Headers(),
      new Headers({ "X-Desktop-Token": "x".repeat(32) }),
      new Headers({ Authorization: `Bearer ${env.ORDINE_AGENT_API_TOKEN}` }),
    ]) {
      expect((await agentsRoutes.request("/", { headers })).status).toBe(401);
    }
    expect(getAll).not.toHaveBeenCalled();
  });

  it("still requires the agent bearer in standalone mode", async () => {
    env.DESKTOP_MODE = false;
    const desktop = await agentsRoutes.request("/", {
      headers: { "X-Desktop-Token": env.DESKTOP_AUTH_TOKEN },
    });
    expect(desktop.status).toBe(401);
    const agent = await agentsRoutes.request("/", {
      headers: { Authorization: `Bearer ${env.ORDINE_AGENT_API_TOKEN}` },
    });
    expect(agent.status).toBe(200);
    expect(getAll).toHaveBeenCalledOnce();
  });
});
