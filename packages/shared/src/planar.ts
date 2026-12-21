/**
 * Euler's formula and planar graphs. For a simple graph typed as an edge list, this works out
 * V, E, the number of components C and the girth g (shortest cycle, by breadth-first search),
 * then applies the edge bounds that follow from V − E + F = 1 + C:
 *   E ≤ 3V − 6 (V ≥ 3), and E ≤ g(V − 2)/(g − 2) when the shortest cycle has g ≥ 4 edges.
 * A failed bound proves the graph is not planar. Passing them proves nothing, except that a
 * forest, or any graph on at most 4 vertices, is always planar. Deterministic, no AI.
 */
import { parseSimpleGraph, type SimpleGraph } from './graphprops';

export interface PlanarTest {
  name: string;
  /** Most edges a planar graph of this size can have. */
  bound: number;
  /** The bound as written, such as "3V − 6 = 9". */
  formula: string;
  holds: boolean;
}

export interface PlanarResult {
  graph: SimpleGraph;
  v: number;
  e: number;
  c: number;
  /** Shortest cycle length, or null for a forest. */
  girth: number | null;
  /** One shortest cycle, as vertex names in order. */
  cycle: string[] | null;
  tests: PlanarTest[];
  verdict: 'planar' | 'not planar' | 'unknown';
  /** F = E − V + C + 1, the faces of any planar drawing. */
  faces: number;
  /** 2E ÷ F, the mean face length of a planar drawing. */
  meanFace: number;
  answer: string;
}

const fmt = (x: number) => (Number.isInteger(x) ? String(x) : String(Number(x.toPrecision(4))));

export function parsePlanar(text: string): { values?: SimpleGraph; error?: string } {
  const out = parseSimpleGraph(text);
  if (!out.graph) return { error: out.error };
  if (!out.graph.edges.length) return { error: 'Add at least one edge, like A-B.' };
  return { values: out.graph };
}

/** Shortest cycle by a breadth-first search from every vertex. */
export function shortestCycle(n: number, edges: [number, number][]): number[] | null {
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of edges) {
    adj[a]!.push(b);
    adj[b]!.push(a);
  }
  let best: number[] | null = null;
  for (let s = 0; s < n; s++) {
    const dist = new Array<number>(n).fill(-1);
    const parent = new Array<number>(n).fill(-1);
    dist[s] = 0;
    const queue = [s];
    for (let qi = 0; qi < queue.length; qi++) {
      const u = queue[qi]!;
      for (const w of adj[u]!) {
        if (dist[w] === -1) {
          dist[w] = dist[u]! + 1;
          parent[w] = u;
          queue.push(w);
        } else if (w !== parent[u]) {
          const len = dist[u]! + dist[w]! + 1;
          if (!best || len < best.length) {
            const up: number[] = [];
            for (let x = u; x !== -1; x = parent[x]!) up.push(x);
            const wp: number[] = [];
            for (let x = w; x !== -1; x = parent[x]!) wp.push(x);
            // s … u then w … back towards s (s appears once).
            best = [...up.reverse(), ...wp.slice(0, -1)];
          }
        }
      }
    }
  }
  return best;
}

function countComponents(n: number, edges: [number, number][]): number {
  const p = Array.from({ length: n }, (_, i) => i);
  const find = (x: number): number => (p[x] === x ? x : (p[x] = find(p[x]!)));
  let c = n;
  for (const [a, b] of edges) {
    const [ra, rb] = [find(a), find(b)];
    if (ra !== rb) {
      p[ra] = rb;
      c--;
    }
  }
  return c;
}

export function solvePlanar(graph: SimpleGraph): PlanarResult {
  const v = graph.vertices.length;
  const e = graph.edges.length;
  const c = countComponents(v, graph.edges);
  const cyc = shortestCycle(v, graph.edges);
  const girth = cyc ? cyc.length : null;
  const tests: PlanarTest[] = [];
  if (v >= 3) {
    const bound = 3 * v - 6;
    tests.push({ name: 'Every face has at least 3 edges', bound, formula: `3V − 6 = ${bound}`, holds: e <= bound });
  }
  if (girth !== null && girth >= 4) {
    const bound = (girth * (v - 2)) / (girth - 2);
    const formula = girth === 4 ? `2V − 4 = ${bound}` : `${girth}(V − 2)/${girth - 2} = ${fmt(bound)}`;
    tests.push({ name: `Every face has at least ${girth} edges (girth ${girth})`, bound, formula, holds: e <= bound + 1e-9 });
  }
  const failed = tests.find((t) => !t.holds);
  const faces = e - v + c + 1;
  const meanFace = (2 * e) / faces;
  let verdict: PlanarResult['verdict'];
  let answer: string;
  if (failed) {
    verdict = 'not planar';
    answer = `Not planar: E = ${e} is more than ${failed.formula}${failed.name.includes('girth') ? `, the most a planar graph of girth ${girth} can have` : ''}.`;
  } else if (girth === null) {
    verdict = 'planar';
    answer = `Planar: a forest has no cycles, so any drawing has F = E − V + C + 1 = ${faces} face.`;
  } else if (v <= 4) {
    verdict = 'planar';
    answer = `Planar: every graph on 4 or fewer vertices is planar, so it has F = E − V + C + 1 = ${faces} faces.`;
  } else {
    verdict = 'unknown';
    const best = tests.reduce((m, t) => (t.bound < m.bound ? t : m));
    answer = `Passes the Euler tests (E = ${e} ≤ ${best.formula}), so they cannot rule it out. If it is planar, every drawing has F = E − V + C + 1 = ${faces} faces.`;
  }
  return { graph, v, e, c, girth, cycle: cyc ? cyc.map((i) => graph.vertices[i]!) : null, tests, verdict, faces, meanFace, answer };
}
