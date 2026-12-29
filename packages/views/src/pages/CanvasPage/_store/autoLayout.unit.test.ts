import { describe, it, expect } from "vitest";
import { computeAutoLayout } from "./autoLayout";
import type { PipelineNode, PipelineEdge } from "./canvasSlice";

const makeNode = (id: string, x = 0, y = 0, w = 280, h = 120): PipelineNode =>
  ({
    id,
    type: "operation",
    position: { x, y },
    measured: { width: w, height: h },
    data: {
      label: id,
      nodeType: "operation",
      operationId: "",
      operationName: "",
      status: "idle",
    },
  }) as PipelineNode;

const makeEdge = (source: string, target: string): PipelineEdge =>
  ({ id: `${source}-${target}`, source, target }) as PipelineEdge;

const makeCompoundNode = (
  id: string,
  childNodeIds: string[],
  x = 0,
  y = 0,
  w = 280,
  h = 120,
): PipelineNode =>
  ({
    id,
    type: "compound",
    position: { x, y },
    measured: { width: w, height: h },
    data: {
      label: id,
      nodeType: "compound",
      childNodeIds,
    },
  }) as PipelineNode;

const nodeWidth = (n: PipelineNode) =>
  (n.style?.width as number | undefined) ?? n.measured?.width ?? 280;

const nodeHeight = (n: PipelineNode) =>
  (n.style?.height as number | undefined) ?? n.measured?.height ?? 120;

const centerY = (n: PipelineNode) => n.position.y + nodeHeight(n) / 2;

const rightEdge = (n: PipelineNode) => n.position.x + nodeWidth(n);

const expectAllEdgesLeftToRight = (nodes: PipelineNode[], edges: PipelineEdge[]) => {
  const byId = new Map(nodes.map((n) => [n.id, n]));
  for (const edge of edges) {
    const src = byId.get(edge.source)!;
    const dst = byId.get(edge.target)!;
    expect(rightEdge(src)).toBeLessThanOrEqual(dst.position.x);
  }
};

const expectNoOverlap = (nodes: PipelineNode[]) => {
  const topLevel = nodes.filter((n) => !n.parentId);
  for (const [i, a] of topLevel.entries()) {
    for (const b of topLevel.slice(i + 1)) {
      const separatedX = rightEdge(a) <= b.position.x || rightEdge(b) <= a.position.x;
      const separatedY =
        a.position.y + nodeHeight(a) <= b.position.y ||
        b.position.y + nodeHeight(b) <= a.position.y;
      expect(separatedX || separatedY).toBe(true);
    }
  }
};

describe("computeAutoLayout", () => {
  it("returns empty array for no nodes", () => {
    expect(computeAutoLayout([], [])).toEqual([]);
  });

  it("places a single node at a defined position", () => {
    const nodes = [makeNode("a", 500, 500)];
    const result = computeAutoLayout(nodes, []);
    expect(typeof result[0].position.x).toBe("number");
    expect(typeof result[0].position.y).toBe("number");
  });

  it("linear chain: A → B → C placed left-to-right on same horizontal midline", () => {
    const nodes = [makeNode("a"), makeNode("b"), makeNode("c")];
    const edges = [makeEdge("a", "b"), makeEdge("b", "c")];
    const result = computeAutoLayout(nodes, edges);

    expect(result[0].position.x).toBeLessThan(result[1].position.x);
    expect(result[1].position.x).toBeLessThan(result[2].position.x);
    expect(result[0].position.y).toBe(0);
    expect(result[1].position.y).toBe(0);
    expect(result[2].position.y).toBe(0);
    expectAllEdgesLeftToRight(result, edges);
  });

  it("3-way parallel fan-out: A is vertically centered and equidistant from top & bottom branches", () => {
    const nodes = [makeNode("a"), makeNode("b"), makeNode("c"), makeNode("d")];
    const edges = [makeEdge("a", "b"), makeEdge("a", "c"), makeEdge("a", "d")];
    const result = computeAutoLayout(nodes, edges);
    const byId = Object.fromEntries(result.map((n) => [n.id, n]));

    expect(byId.a.position.x).toBeLessThan(byId.b.position.x);
    expect(byId.b.position.x).toBe(byId.c.position.x);
    expect(byId.c.position.x).toBe(byId.d.position.x);

    const ys = [centerY(byId.b), centerY(byId.c), centerY(byId.d)].sort((u, v) => u - v);
    expect(ys[1]).toBeCloseTo(centerY(byId.a), 5);
    expect(Math.abs(ys[0]! - centerY(byId.a))).toBeCloseTo(Math.abs(ys[2]! - centerY(byId.a)), 5);
    expectAllEdgesLeftToRight(result, edges);
    expectNoOverlap(result);
  });

  it("preserves node ids and data", () => {
    const nodes = [makeNode("x"), makeNode("y")];
    const edges = [makeEdge("x", "y")];
    const result = computeAutoLayout(nodes, edges);
    expect(result.map((n) => n.id)).toEqual(["x", "y"]);
    expect(result[0].data.label).toBe("x");
  });

  it("nodes do not overlap horizontally in a chain with mixed widths", () => {
    const a = makeNode("a", 0, 0, 200, 100);
    const b = makeNode("b", 0, 0, 300, 100);
    const edges = [makeEdge("a", "b")];
    const result = computeAutoLayout([a, b], edges);
    expectAllEdgesLeftToRight(result, edges);
    expectNoOverlap(result);
  });

  it("2-to-1 balanced fan-in: both inputs are vertically and horizontally equidistant from target", () => {
    // Mixed widths & heights: e.g. side input (200x90) + main feeder (280x120) → target (280x120) → out
    const nodes = [
      makeNode("a", 0, 0, 280, 120),
      makeNode("b", 0, 0, 280, 120),
      makeNode("c", 0, 0, 280, 120),
      makeNode("d", 0, 0, 200, 90),
    ];
    const edges = [makeEdge("a", "b"), makeEdge("b", "c"), makeEdge("d", "b")];
    const result = computeAutoLayout(nodes, edges);
    const byId = Object.fromEntries(result.map((n) => [n.id, n]));

    // Equal horizontal distance from right edges of A and D to left edge of B
    const distAX = byId.b.position.x - rightEdge(byId.a);
    const distDX = byId.b.position.x - rightEdge(byId.d);
    expect(distAX).toBeCloseTo(distDX, 5);

    // Equal vertical distance from centers of A and D to center of B
    const distAY = Math.abs(centerY(byId.a) - centerY(byId.b));
    const distDY = Math.abs(centerY(byId.d) - centerY(byId.b));
    expect(distAY).toBeCloseTo(distDY, 5);

    // Target B and output C stay aligned on the same midline
    expect(centerY(byId.b)).toBeCloseTo(centerY(byId.c), 5);
    expectAllEdgesLeftToRight(result, edges);
    expectNoOverlap(result);
  });

  it("asymmetric branch join: late side input and feeder chain sit equidistant from target", () => {
    // A → B → D → E and X → D (where X is narrower than B)
    const nodes = [
      makeNode("a", 0, 0, 240, 120),
      makeNode("b", 0, 0, 280, 120),
      makeNode("x", 0, 0, 210, 100),
      makeNode("d", 0, 0, 280, 120),
      makeNode("e", 0, 0, 280, 120),
    ];
    const edges = [makeEdge("a", "b"), makeEdge("b", "d"), makeEdge("x", "d"), makeEdge("d", "e")];
    const result = computeAutoLayout(nodes, edges);
    const byId = Object.fromEntries(result.map((n) => [n.id, n]));

    // X and B are right-aligned to the exact same distance from D
    expect(byId.d.position.x - rightEdge(byId.x)).toBeCloseTo(
      byId.d.position.x - rightEdge(byId.b),
      5,
    );
    // X and B are vertically symmetric around D
    expect(Math.abs(centerY(byId.x) - centerY(byId.d))).toBeCloseTo(
      Math.abs(centerY(byId.b) - centerY(byId.d)),
      5,
    );
    // Feeder chain A → B stays straight horizontally
    expect(centerY(byId.a)).toBeCloseTo(centerY(byId.b), 5);
    // Output chain D → E stays straight horizontally
    expect(centerY(byId.d)).toBeCloseTo(centerY(byId.e), 5);
    expectAllEdgesLeftToRight(result, edges);
    expectNoOverlap(result);
  });

  it("diamond: A and D share midline while B and C sit symmetrically above and below", () => {
    const nodes = [makeNode("a"), makeNode("b"), makeNode("c"), makeNode("d")];
    const edges = [makeEdge("a", "b"), makeEdge("b", "d"), makeEdge("a", "c"), makeEdge("c", "d")];
    const result = computeAutoLayout(nodes, edges);
    const byId = Object.fromEntries(result.map((n) => [n.id, n]));

    expect(centerY(byId.a)).toBeCloseTo(centerY(byId.d), 5);
    expect(byId.b.position.x).toBe(byId.c.position.x);
    expect(byId.a.position.x).toBeLessThan(byId.b.position.x);
    expect(byId.b.position.x).toBeLessThan(byId.d.position.x);
    expect(Math.abs(centerY(byId.b) - centerY(byId.a))).toBeCloseTo(
      Math.abs(centerY(byId.c) - centerY(byId.a)),
      5,
    );
    expectAllEdgesLeftToRight(result, edges);
    expectNoOverlap(result);
  });

  it("multi-step parallel branches stay on straight parallel tracks without crossings", () => {
    const nodes = [
      makeNode("a"),
      makeNode("b"),
      makeNode("c"),
      makeNode("d"),
      makeNode("e"),
      makeNode("f"),
      makeNode("g"),
      makeNode("h"),
    ];
    const edges = [
      makeEdge("a", "b"),
      makeEdge("b", "c"),
      makeEdge("c", "d"),
      makeEdge("a", "e"),
      makeEdge("e", "f"),
      makeEdge("f", "d"),
      makeEdge("a", "g"),
      makeEdge("g", "h"),
    ];
    const result = computeAutoLayout(nodes, edges);
    const byId = Object.fromEntries(result.map((n) => [n.id, n]));

    expect(centerY(byId.e)).toBeCloseTo(centerY(byId.f), 5);
    expect(centerY(byId.b)).toBeCloseTo(centerY(byId.c), 5);
    expect(centerY(byId.g)).toBeCloseTo(centerY(byId.h), 5);
    expect(Math.abs(centerY(byId.f) - centerY(byId.d))).toBeCloseTo(
      Math.abs(centerY(byId.c) - centerY(byId.d)),
      5,
    );
    expectAllEdgesLeftToRight(result, edges);
    expectNoOverlap(result);
  });

  it("3-to-1 fan-in: center input aligns straight with target while upper and lower inputs are symmetric", () => {
    const nodes = [makeNode("a"), makeNode("b"), makeNode("c"), makeNode("d"), makeNode("e")];
    const edges = [makeEdge("a", "b"), makeEdge("b", "c"), makeEdge("d", "b"), makeEdge("e", "b")];
    const result = computeAutoLayout(nodes, edges);
    const byId = Object.fromEntries(result.map((n) => [n.id, n]));

    expect(centerY(byId.b)).toBeCloseTo(centerY(byId.c), 5);
    const inputYs = [centerY(byId.a), centerY(byId.d), centerY(byId.e)].sort((u, v) => u - v);
    expect(inputYs[1]).toBeCloseTo(centerY(byId.b), 5);
    expect(Math.abs(inputYs[0]! - centerY(byId.b))).toBeCloseTo(
      Math.abs(inputYs[2]! - centerY(byId.b)),
      5,
    );
    expectAllEdgesLeftToRight(result, edges);
    expectNoOverlap(result);
  });

  it("disconnected components stack cleanly without overlapping", () => {
    const nodes = [makeNode("a"), makeNode("b"), makeNode("p"), makeNode("q")];
    const edges = [makeEdge("a", "b"), makeEdge("p", "q")];
    const result = computeAutoLayout(nodes, edges);
    const byId = Object.fromEntries(result.map((n) => [n.id, n]));

    expect(byId.a.position.x).toBeLessThan(byId.b.position.x);
    expect(byId.p.position.x).toBeLessThan(byId.q.position.x);
    expect(centerY(byId.a)).toBeCloseTo(centerY(byId.b), 5);
    expect(centerY(byId.p)).toBeCloseTo(centerY(byId.q), 5);
    expect(byId.p.position.y).toBeGreaterThan(byId.a.position.y + 120);
    expectNoOverlap(result);
  });

  it("handles cycles safely without hanging or overlapping", () => {
    const nodes = [makeNode("a"), makeNode("b"), makeNode("c")];
    const edges = [makeEdge("a", "b"), makeEdge("b", "c"), makeEdge("c", "a")];
    const result = computeAutoLayout(nodes, edges);
    const byId = Object.fromEntries(result.map((n) => [n.id, n]));

    expect(byId.a.position.x).toBeLessThan(byId.b.position.x);
    expect(byId.b.position.x).toBeLessThan(byId.c.position.x);
    expectNoOverlap(result);
  });

  // ── Compound node tests ───────────────────────────────────────────────────

  it("compound node with children: vertically centered along main flow and boundary edges respected", () => {
    const g = makeCompoundNode("g", ["b", "c"]);
    const b = makeNode("b");
    const c = makeNode("c");
    const a = makeNode("a");
    const d = makeNode("d");

    const edges = [makeEdge("a", "b"), makeEdge("b", "c"), makeEdge("c", "d")];

    const result = computeAutoLayout([a, g, b, c, d], edges);
    const byId = Object.fromEntries(result.map((n) => [n.id, n]));

    expect(centerY(byId.a)).toBeCloseTo(centerY(byId.g), 5);
    expect(centerY(byId.g)).toBeCloseTo(centerY(byId.d), 5);
    expect(byId.a.position.x).toBeLessThan(byId.g.position.x);
    expect(byId.g.position.x).toBeLessThan(byId.d.position.x);

    expect(byId.b.parentId).toBe("g");
    expect(byId.c.parentId).toBe("g");
    expect(byId.b.position.x).toBeLessThan(byId.c.position.x);
    expect(byId.b.position.y).toBeGreaterThanOrEqual(48);
    expectNoOverlap(result);
  });

  it("compound node expands to fit children", () => {
    const g = makeCompoundNode("g", ["b", "c"]);
    const b = makeNode("b");
    const c = makeNode("c");
    const edges = [makeEdge("b", "c")];

    const result = computeAutoLayout([g, b, c], edges);
    const byId = Object.fromEntries(result.map((n) => [n.id, n]));

    const minExpectedWidth = 2 * 280 + 80 + 2 * 40;
    expect(byId.g.style?.width).toBeGreaterThanOrEqual(minExpectedWidth);
    expect(byId.g.style?.height).toBeGreaterThanOrEqual(120 + 48 + 40);
  });

  it("compound node on main path takes expanded space", () => {
    const a = makeNode("a");
    const g = makeCompoundNode("g", ["b"]);
    const b = makeNode("b");
    const c = makeNode("c");
    const edges = [makeEdge("a", "g"), makeEdge("g", "c")];

    const result = computeAutoLayout([a, g, b, c], edges);
    const byId = Object.fromEntries(result.map((n) => [n.id, n]));
    const gWidth = nodeWidth(byId.g);

    expect(byId.a.position.x).toBeLessThan(byId.g.position.x);
    expect(byId.c.position.x).toBeGreaterThanOrEqual(byId.g.position.x + gWidth);
    expectNoOverlap(result);
  });
});
