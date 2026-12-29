import type { PipelineNode, PipelineEdge } from "./canvasSlice";

const DEFAULT_WIDTH = 280;
const DEFAULT_HEIGHT = 120;
const H_GAP = 80;
const V_GAP = 60;
const COMPONENT_GAP = 100;
const COMPOUND_PAD_X = 40;
const COMPOUND_PAD_BOTTOM = 40;
const COMPOUND_HEADER_H = 48;
const BARYCENTER_SWEEPS = 4;
const RELAXATION_PASSES = 8;

interface Size {
  w: number;
  h: number;
}

interface Point {
  x: number;
  y: number;
}

interface DirectedEdge {
  source: string;
  target: string;
}

// ── Remove cycles deterministically (DFS back-edge filtering) ───────────────
const buildAcyclicEdges = (nodeIds: string[], edges: DirectedEdge[]): DirectedEdge[] => {
  const nodeSet = new Set(nodeIds);
  const uniqueEdges: DirectedEdge[] = [];
  const seenEdge = new Set<string>();

  for (const edge of edges) {
    if (!nodeSet.has(edge.source) || !nodeSet.has(edge.target)) continue;
    if (edge.source === edge.target) continue;
    const key = `${edge.source}\0${edge.target}`;
    if (seenEdge.has(key)) continue;
    seenEdge.add(key);
    uniqueEdges.push(edge);
  }

  const adj = new Map<string, string[]>();
  const inDeg = new Map<string, number>();
  for (const id of nodeIds) {
    adj.set(id, []);
    inDeg.set(id, 0);
  }
  for (const edge of uniqueEdges) {
    adj.get(edge.source)!.push(edge.target);
    inDeg.set(edge.target, (inDeg.get(edge.target) ?? 0) + 1);
  }

  const visitOrder = [
    ...nodeIds.filter((id) => (inDeg.get(id) ?? 0) === 0),
    ...nodeIds.filter((id) => (inDeg.get(id) ?? 0) > 0),
  ];

  const state = new Map<string, "visiting" | "visited">();
  const backEdges = new Set<string>();

  const dfs = (u: string) => {
    state.set(u, "visiting");
    for (const v of adj.get(u) ?? []) {
      const vState = state.get(v);
      if (vState === "visiting") {
        backEdges.add(`${u}\0${v}`);
      } else if (vState === undefined) {
        dfs(v);
      }
    }
    state.set(u, "visited");
  };

  for (const id of visitOrder) {
    if (state.get(id) === undefined) dfs(id);
  }

  return uniqueEdges.filter((edge) => !backEdges.has(`${edge.source}\0${edge.target}`));
};

// ── Kahn's topological sort on an acyclic graph ─────────────────────────────
const topoSort = (nodeIds: string[], edges: DirectedEdge[]): string[] => {
  const adj = new Map<string, string[]>();
  const inDeg = new Map<string, number>();

  for (const id of nodeIds) {
    adj.set(id, []);
    inDeg.set(id, 0);
  }
  for (const edge of edges) {
    adj.get(edge.source)!.push(edge.target);
    inDeg.set(edge.target, (inDeg.get(edge.target) ?? 0) + 1);
  }

  const queue: string[] = [];
  for (const id of nodeIds) {
    if (inDeg.get(id) === 0) queue.push(id);
  }

  const result: string[] = [];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    result.push(cur);
    for (const next of adj.get(cur) ?? []) {
      const remaining = (inDeg.get(next) ?? 1) - 1;
      inDeg.set(next, remaining);
      if (remaining === 0) queue.push(next);
    }
  }

  for (const id of nodeIds) {
    if (!result.includes(id)) result.push(id);
  }

  return result;
};

// ── Partition into weakly connected components ──────────────────────────────
const findWeakComponents = (nodeIds: string[], edges: DirectedEdge[]): string[][] => {
  const undirected = new Map<string, string[]>();
  for (const id of nodeIds) undirected.set(id, []);
  for (const edge of edges) {
    undirected.get(edge.source)?.push(edge.target);
    undirected.get(edge.target)?.push(edge.source);
  }

  const indexOf = new Map(nodeIds.map((id, idx) => [id, idx]));
  const visited = new Set<string>();
  const components: string[][] = [];

  for (const start of nodeIds) {
    if (visited.has(start)) continue;
    const comp: string[] = [];
    const queue: string[] = [start];
    visited.add(start);

    while (queue.length > 0) {
      const cur = queue.shift()!;
      comp.push(cur);
      for (const neighbor of undirected.get(cur) ?? []) {
        if (!visited.has(neighbor)) {
          visited.add(neighbor);
          queue.push(neighbor);
        }
      }
    }

    comp.sort((a, b) => (indexOf.get(a) ?? 0) - (indexOf.get(b) ?? 0));
    components.push(comp);
  }

  components.sort((a, b) => {
    if (b.length !== a.length) return b.length - a.length;

    return (indexOf.get(a[0]!) ?? 0) - (indexOf.get(b[0]!) ?? 0);
  });

  return components;
};

// ── Pick the closest unoccupied vertical lane (0 = backbone, <0 above, >0 below)
const pickFreeLane = (
  occupied: Set<number>,
  preferredLane: number | null,
  maxRankSearch: number,
): number => {
  if (preferredLane !== null && preferredLane !== 0) {
    if (!occupied.has(preferredLane)) return preferredLane;

    const step = preferredLane < 0 ? -1 : 1;
    const sameSide = Array.from(
      { length: maxRankSearch + 2 },
      (_, index) => preferredLane + step * (index + 1),
    ).find((candidate) => candidate !== 0 && !occupied.has(candidate));
    if (sameSide !== undefined) return sameSide;
  }

  for (const distance of Array.from({ length: maxRankSearch + 4 }, (_, index) => index + 1)) {
    if (!occupied.has(-distance)) return -distance;
    if (!occupied.has(distance)) return distance;
  }

  return 1;
};

// ── Exact 1D symmetric packing (Pool Adjacent Violators) ────────────────────
// Finds center Y positions minimizing sum((y_i - target_i)^2) subject to
// y_i - y_{i-1} >= (h_{i-1} + h_i) / 2 + V_GAP. Guarantees exact bilateral
// symmetry around converging/diverging nodes even with variable node heights.
const packColumnCenters = (
  colIds: string[],
  desired: Map<string, number>,
  getSize: (id: string) => Size,
): number[] => {
  if (colIds.length === 0) return [];

  const offsets: number[] = [0];
  for (const index of Array.from({ length: colIds.length - 1 }, (_, i) => i + 1)) {
    const prevH = getSize(colIds[index - 1]!).h;
    const curH = getSize(colIds[index]!).h;
    offsets.push(offsets[index - 1]! + (prevH + curH) / 2 + V_GAP);
  }

  interface PavBlock {
    start: number;
    end: number;
    sum: number;
    count: number;
  }

  const blocks: PavBlock[] = [];
  for (const [index, id] of colIds.entries()) {
    const shifted = (desired.get(id) ?? 0) - offsets[index]!;
    blocks.push({ start: index, end: index, sum: shifted, count: 1 });

    while (blocks.length >= 2) {
      const right = blocks.at(-1)!;
      const left = blocks.at(-2)!;
      if (left.sum / left.count > right.sum / right.count) {
        blocks.pop();
        left.end = right.end;
        left.sum += right.sum;
        left.count += right.count;
      } else {
        break;
      }
    }
  }

  const result: number[] = Array.from({ length: colIds.length }, () => 0);
  for (const block of blocks) {
    const value = block.sum / block.count;
    for (const index of Array.from(
      { length: block.end - block.start + 1 },
      (_, offset) => block.start + offset,
    )) {
      result[index] = value + offsets[index]!;
    }
  }

  return result;
};

const averageOf = (values: number[]): number | null => {
  if (values.length === 0) return null;

  return values.reduce((acc, value) => acc + value, 0) / values.length;
};

// ── Layout a single weakly connected DAG component ──────────────────────────
const layoutComponent = (
  compIds: string[],
  compEdges: DirectedEdge[],
  getSize: (id: string) => Size,
): { positions: Map<string, Point>; minY: number; maxY: number; maxX: number } => {
  const dagEdges = buildAcyclicEdges(compIds, compEdges);
  const order = topoSort(compIds, dagEdges);

  const fwd = new Map<string, string[]>();
  const rev = new Map<string, string[]>();
  for (const id of compIds) {
    fwd.set(id, []);
    rev.set(id, []);
  }
  for (const edge of dagEdges) {
    fwd.get(edge.source)!.push(edge.target);
    rev.get(edge.target)!.push(edge.source);
  }

  // 1. Longest-path rank (strictly guarantees rank[u] < rank[v] for every edge u → v)
  const rank = new Map<string, number>();
  const longestPred = new Map<string, string | null>();
  for (const id of order) {
    const preds = rev.get(id) ?? [];
    if (preds.length === 0) {
      rank.set(id, 0);
      longestPred.set(id, null);
    } else {
      const best = preds.reduce(
        (acc, pred) => {
          const predRank = rank.get(pred) ?? 0;

          return predRank > acc.maxRank ? { maxRank: predRank, pred } : acc;
        },
        { maxRank: -1, pred: null as string | null },
      );
      rank.set(id, best.maxRank + 1);
      longestPred.set(id, best.pred);
    }
  }

  // 2. Extract the main backbone (longest directed path in the component)
  const backboneEnd = order.reduce(
    (acc, id) => {
      const curRank = rank.get(id) ?? 0;

      return curRank > acc.maxRank ? { id, maxRank: curRank } : acc;
    },
    { id: order[0]!, maxRank: -1 },
  ).id;

  const backbone: string[] = [];
  const cursor = { node: backboneEnd as string | null };
  while (cursor.node !== null) {
    backbone.unshift(cursor.node);
    cursor.node = longestPred.get(cursor.node) ?? null;
  }
  const backboneSet = new Set(backbone);

  // 3. Identify nodes reachable forward from the backbone
  const hasBackboneAncestor = new Set<string>(backbone);
  for (const id of order) {
    if (hasBackboneAncestor.has(id)) continue;
    const preds = rev.get(id) ?? [];
    if (preds.some((pred) => hasBackboneAncestor.has(pred))) {
      hasBackboneAncestor.add(id);
    }
  }

  // 4. Right-align pure side-input subtrees snugly right before their targets
  for (const id of [...order].reverse()) {
    if (backboneSet.has(id) || hasBackboneAncestor.has(id)) continue;
    const succs = fwd.get(id) ?? [];
    if (succs.length === 0) continue;
    const minSuccRank = Math.min(...succs.map((succ) => rank.get(succ) ?? 0));
    const desiredRank = minSuccRank - 1;
    if (desiredRank > (rank.get(id) ?? 0)) {
      rank.set(id, desiredRank);
    }
  }

  const minRank = Math.min(...compIds.map((id) => rank.get(id) ?? 0));
  if (minRank !== 0) {
    for (const id of compIds) {
      rank.set(id, (rank.get(id) ?? 0) - minRank);
    }
  }

  // 5. Initial lane ordering: backbone in middle, side branches cleanly above/below
  const laneOf = new Map<string, number>();
  const occupied = new Map<number, Set<number>>();
  const markOccupied = (col: number, lane: number) => {
    if (!occupied.has(col)) occupied.set(col, new Set());
    occupied.get(col)!.add(lane);
  };

  for (const id of backbone) {
    const col = rank.get(id) ?? 0;
    laneOf.set(id, 0);
    markOccupied(col, 0);
  }

  for (const id of order) {
    if (backboneSet.has(id)) continue;
    const col = rank.get(id) ?? 0;
    const colOccupied = occupied.get(col) ?? new Set<number>();

    const preds = rev.get(id) ?? [];
    const sidePredLane =
      preds
        .map((pred) => laneOf.get(pred))
        .find((lane): lane is number => lane !== undefined && lane !== 0) ?? null;

    const chosenLane = pickFreeLane(colOccupied, sidePredLane, compIds.length);
    laneOf.set(id, chosenLane);
    markOccupied(col, chosenLane);
  }

  // 6. Group nodes by column and run barycenter sweeps to eliminate edge crossings
  const maxRank = Math.max(...compIds.map((id) => rank.get(id) ?? 0));
  const columns: string[][] = Array.from({ length: maxRank + 1 }, () => []);
  for (const id of compIds) {
    columns[rank.get(id) ?? 0]!.push(id);
  }
  for (const colIds of columns) {
    colIds.sort((a, b) => (laneOf.get(a) ?? 0) - (laneOf.get(b) ?? 0));
  }

  const orderIndex = new Map<string, number>();
  const refreshOrderIndices = () => {
    for (const colIds of columns) {
      for (const [idx, id] of colIds.entries()) {
        orderIndex.set(id, idx);
      }
    }
  };
  refreshOrderIndices();

  for (const sweep of Array.from({ length: BARYCENTER_SWEEPS }, (_, idx) => idx)) {
    const forwardSweep = sweep % 2 === 0;
    const colIndices = forwardSweep
      ? Array.from({ length: maxRank }, (_, idx) => idx + 1)
      : Array.from({ length: maxRank }, (_, idx) => maxRank - 1 - idx);

    for (const col of colIndices) {
      const colIds = columns[col]!;
      if (colIds.length <= 1) continue;
      const neighborMap = forwardSweep ? rev : fwd;

      const weights = new Map<string, number>();
      for (const id of colIds) {
        const neighbors = neighborMap.get(id) ?? [];
        const avg = averageOf(neighbors.map((n) => orderIndex.get(n) ?? 0));
        weights.set(id, avg ?? orderIndex.get(id) ?? 0);
      }

      colIds.sort((a, b) => {
        const diff = (weights.get(a) ?? 0) - (weights.get(b) ?? 0);
        if (Math.abs(diff) > 1e-6) return diff;

        return (orderIndex.get(a) ?? 0) - (orderIndex.get(b) ?? 0);
      });
      refreshOrderIndices();
    }
  }

  // 7. Symmetric vertical centering via iterative PAV relaxation
  //    Seed every column centered symmetrically around Y = 0.
  const centerY = new Map<string, number>();
  const zeroTargets = new Map<string, number>(compIds.map((id) => [id, 0]));
  for (const colIds of columns) {
    const packed = packColumnCenters(colIds, zeroTargets, getSize);
    for (const [idx, id] of colIds.entries()) {
      centerY.set(id, packed[idx]!);
    }
  }

  const relaxColumn = (col: number, mode: "forward" | "backward") => {
    const colIds = columns[col]!;
    if (colIds.length === 0) return;

    const desired = new Map<string, number>();
    for (const id of colIds) {
      const target =
        mode === "forward"
          ? averageOf((rev.get(id) ?? []).map((p) => centerY.get(p) ?? 0))
          : averageOf((fwd.get(id) ?? []).map((s) => centerY.get(s) ?? 0));

      desired.set(id, target ?? centerY.get(id) ?? 0);
    }

    const packed = packColumnCenters(colIds, desired, getSize);
    for (const [idx, id] of colIds.entries()) {
      centerY.set(id, packed[idx]!);
    }
  };

  for (const _pass of Array.from({ length: RELAXATION_PASSES })) {
    for (const col of Array.from({ length: maxRank + 1 }, (_, idx) => maxRank - idx)) {
      relaxColumn(col, "backward");
    }
    for (const col of Array.from({ length: maxRank + 1 }, (_, idx) => idx)) {
      relaxColumn(col, "forward");
    }
  }

  // Normalize vertical reference so single-node anchor columns sit cleanly around Y = 0.
  const anchorNodeId = [...columns].reverse().find((colIds) => colIds.length === 1)?.[0] ?? null;
  const allCenters = compIds.map((id) => centerY.get(id) ?? 0);
  const referenceCenter =
    anchorNodeId === null ? (averageOf(allCenters) ?? 0) : (centerY.get(anchorNodeId) ?? 0);
  const referenceHeight = anchorNodeId === null ? DEFAULT_HEIGHT : getSize(anchorNodeId).h;
  const yNormalizeOffset = referenceHeight / 2 - referenceCenter;

  // 8. Column X coordinates with balanced per-node horizontal alignment:
  //    - Pure inputs (no preds, has succs): right-aligned so all inputs share equal H_GAP to their target
  //    - Pure outputs (has preds, no succs): left-aligned so all outputs share equal H_GAP from their source
  //    - Interior / isolated nodes: horizontally centered within their column
  const colWidths = columns.map((colIds) =>
    colIds.reduce((maxW, id) => Math.max(maxW, getSize(id).w), 0),
  );
  const colX: number[] = [];
  const xCursor = { x: 0 };
  for (const width of colWidths) {
    colX.push(xCursor.x);
    xCursor.x += width + H_GAP;
  }

  const positions = new Map<string, Point>();
  const bounds = { minY: Infinity, maxY: -Infinity, maxX: 0 };

  for (const [col, colIds] of columns.entries()) {
    const colStart = colX[col] ?? 0;
    const colWidth = colWidths[col] ?? DEFAULT_WIDTH;

    for (const id of colIds) {
      const size = getSize(id);
      const hasPreds = (rev.get(id)?.length ?? 0) > 0;
      const hasSuccs = (fwd.get(id)?.length ?? 0) > 0;

      const xOffset =
        !hasPreds && hasSuccs
          ? colWidth - size.w
          : hasPreds && !hasSuccs
            ? 0
            : (colWidth - size.w) / 2;

      const x = colStart + xOffset;
      const cy = (centerY.get(id) ?? 0) + yNormalizeOffset;
      const y = cy - size.h / 2;

      positions.set(id, { x, y });
      bounds.minY = Math.min(bounds.minY, y);
      bounds.maxY = Math.max(bounds.maxY, y + size.h);
      bounds.maxX = Math.max(bounds.maxX, x + size.w);
    }
  }

  return {
    positions,
    minY: Number.isFinite(bounds.minY) ? bounds.minY : 0,
    maxY: Number.isFinite(bounds.maxY) ? bounds.maxY : 0,
    maxX: bounds.maxX,
  };
};

// ── Layout a whole graph (multi-component safe) ─────────────────────────────
const layoutGraph = (
  nodeIds: string[],
  edges: DirectedEdge[],
  getSize: (id: string) => Size,
): { positions: Map<string, Point>; minY: number; maxY: number; maxX: number } => {
  if (nodeIds.length === 0) {
    return { positions: new Map(), minY: 0, maxY: 0, maxX: 0 };
  }

  const components = findWeakComponents(nodeIds, edges);
  const positions = new Map<string, Point>();
  const bounds = { minY: Infinity, maxY: -Infinity, maxX: 0 };
  const nextCompTop = { y: 0 };

  for (const [compIndex, compIds] of components.entries()) {
    const compSet = new Set(compIds);
    const compEdges = edges.filter((e) => compSet.has(e.source) && compSet.has(e.target));
    const laid = layoutComponent(compIds, compEdges, getSize);

    const yShift = compIndex === 0 ? 0 : nextCompTop.y - laid.minY;

    for (const [id, pt] of laid.positions) {
      positions.set(id, { x: pt.x, y: pt.y + yShift });
    }

    const shiftedMinY = laid.minY + yShift;
    const shiftedMaxY = laid.maxY + yShift;
    bounds.minY = Math.min(bounds.minY, shiftedMinY);
    bounds.maxY = Math.max(bounds.maxY, shiftedMaxY);
    bounds.maxX = Math.max(bounds.maxX, laid.maxX);
    nextCompTop.y = shiftedMaxY + COMPONENT_GAP;
  }

  return {
    positions,
    minY: Number.isFinite(bounds.minY) ? bounds.minY : 0,
    maxY: Number.isFinite(bounds.maxY) ? bounds.maxY : 0,
    maxX: bounds.maxX,
  };
};

export const computeAutoLayout = (nodes: PipelineNode[], edges: PipelineEdge[]): PipelineNode[] => {
  if (nodes.length === 0) return [];

  const nodeMap = new Map(nodes.map((n) => [n.id, n]));

  // ── Identify compound nodes and their children ────────────────────────────
  const childToCompound = new Map<string, string>();
  const compoundChildren = new Map<string, string[]>();

  for (const n of nodes) {
    if (n.type === "compound" && n.data && "childNodeIds" in n.data) {
      const childIds = (n.data as { childNodeIds: string[] }).childNodeIds;
      compoundChildren.set(n.id, childIds);
      for (const cid of childIds) {
        childToCompound.set(cid, n.id);
      }
    }
  }

  const childSet = new Set(childToCompound.keys());

  const getRawSize = (id: string): Size => {
    const n = nodeMap.get(id);

    return {
      w: n?.measured?.width ?? DEFAULT_WIDTH,
      h: n?.measured?.height ?? DEFAULT_HEIGHT,
    };
  };

  // ── Layout children inside compounds using the same balanced DAG layout ───
  const compoundSizes = new Map<string, Size>();
  const childRelPos = new Map<string, Point>();

  for (const [compoundId, children] of compoundChildren) {
    const validChildren = children.filter((cid) => nodeMap.has(cid));
    if (validChildren.length === 0) continue;

    const cSet = new Set(validChildren);
    const internalEdges: DirectedEdge[] = edges
      .filter((e) => cSet.has(e.source) && cSet.has(e.target))
      .map((e) => ({ source: e.source, target: e.target }));

    const laid = layoutGraph(validChildren, internalEdges, getRawSize);
    const offsetY = COMPOUND_HEADER_H - laid.minY;

    for (const cid of validChildren) {
      const pt = laid.positions.get(cid) ?? { x: 0, y: 0 };
      childRelPos.set(cid, {
        x: pt.x + COMPOUND_PAD_X,
        y: pt.y + offsetY,
      });
    }

    const expandedW = laid.maxX + 2 * COMPOUND_PAD_X;
    const expandedH = laid.maxY - laid.minY + COMPOUND_HEADER_H + COMPOUND_PAD_BOTTOM;
    compoundSizes.set(compoundId, { w: expandedW, h: expandedH });
  }

  const getTopLevelSize = (id: string): Size => compoundSizes.get(id) ?? getRawSize(id);

  // ── Lift edges crossing compound boundaries to top-level owners ───────────
  const topLevelIds = nodes.filter((n) => !childSet.has(n.id)).map((n) => n.id);
  const topLevelSet = new Set(topLevelIds);
  const topLevelEdges: DirectedEdge[] = [];

  for (const e of edges) {
    const source = childToCompound.get(e.source) ?? e.source;
    const target = childToCompound.get(e.target) ?? e.target;
    if (!topLevelSet.has(source) || !topLevelSet.has(target)) continue;
    if (source === target) continue;
    topLevelEdges.push({ source, target });
  }

  const { positions: positionMap } = layoutGraph(topLevelIds, topLevelEdges, getTopLevelSize);

  return nodes.map((n) => {
    const compoundId = childToCompound.get(n.id);
    if (compoundId) {
      return {
        ...n,
        parentId: compoundId,
        extent: "parent" as const,
        position: childRelPos.get(n.id) ?? n.position,
      };
    }

    const expanded = compoundSizes.get(n.id);
    if (expanded) {
      return {
        ...n,
        position: positionMap.get(n.id) ?? n.position,
        style: { ...n.style, width: expanded.w, height: expanded.h },
      };
    }

    return {
      ...n,
      position: positionMap.get(n.id) ?? n.position,
    };
  });
};
