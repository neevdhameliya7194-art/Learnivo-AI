/**
 * Graph isomorphism of two small simple graphs: compare the invariants (vertices, edges, degree
 * sequence, connected components, triangles), then search every degree-preserving pairing of
 * the vertices for one that keeps every edge, counting all of them. An invariant that differs
 * proves the graphs are not isomorphic; invariants that agree prove nothing on their own.
 * Deterministic, no AI.
 */
import { parseSimpleGraph, type SimpleGraph } from './graphprops';

export const ISOMORPH_LIMITS = { maxVertices: 8 } as const;

export interface IsoInput {
  g: SimpleGraph;
  h: SimpleGraph;
}

export interface IsoInvariant {
  name: string;
  g: string;
  h: string;
  same: boolean;
}

export interface IsoResult {
  input: IsoInput;
  invariants: IsoInvariant[];
  /** First failing invariant, if any. */
  differs?: string;
  /** Degree-preserving pairings of the vertices (product of factorials of the degree classes). */
  pairings: number;
  /** One isomorphism as G index → H index, if any. */
  mapping?: number[];
  /** Number of isomorphisms G → H (equals the automorphisms of G when isomorphic). */
  count: number;
  /** Each G edge with its image in H under the mapping. */
  edgeCheck: { g: string; h: string; ok: boolean }[];
  isomorphic: boolean;
  answer: string;
}

export function parseIsomorphism(gText: string, hText: string): { values?: IsoInput; error?: string } {
  const g = parseSimpleGraph(gText);
  if (g.error) return { error: `Graph G: ${g.error}` };
  const h = parseSimpleGraph(hText);
  if (h.error) return { error: `Graph H: ${h.error}` };
  if (g.graph!.vertices.length > ISOMORPH_LIMITS.maxVertices || h.graph!.vertices.length > ISOMORPH_LIMITS.maxVertices) return { error: `Use at most ${ISOMORPH_LIMITS.maxVertices} vertices in each graph.` };
  return { values: { g: g.graph!, h: h.graph! } };
}

const adjacency = (s: SimpleGraph) => {
  const n = s.vertices.length;
  const a = Array.from({ length: n }, () => Array<boolean>(n).fill(false));
  for (const [x, y] of s.edges) a[x]![y] = a[y]![x] = true;
  return a;
};

const degrees = (s: SimpleGraph) => {
  const d = Array<number>(s.vertices.length).fill(0);
  for (const [x, y] of s.edges) {
    d[x]!++;
    d[y]!++;
  }
  return d;
};

const components = (s: SimpleGraph) => {
  const a = adjacency(s);
  const seen = new Set<number>();
  let k = 0;
  for (let v = 0; v < s.vertices.length; v++) {
    if (seen.has(v)) continue;
    k++;
    const stack = [v];
    seen.add(v);
    while (stack.length) {
      const u = stack.pop()!;
      for (let w = 0; w < s.vertices.length; w++)
        if (a[u]![w] && !seen.has(w)) {
          seen.add(w);
          stack.push(w);
        }
    }
  }
  return k;
};

const triangles = (s: SimpleGraph) => {
  const a = adjacency(s);
  const n = s.vertices.length;
  let t = 0;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++) if (a[i]![j] && a[j]![k] && a[i]![k]) t++;
  return t;
};

const fact = (n: number): number => (n <= 1 ? 1 : n * fact(n - 1));

/** Every bijection G → H that keeps adjacency, by backtracking over degree-matching choices. */
export function isomorphisms(g: SimpleGraph, h: SimpleGraph): number[][] {
  const n = g.vertices.length;
  if (n !== h.vertices.length || g.edges.length !== h.edges.length) return [];
  const ag = adjacency(g);
  const ah = adjacency(h);
  const dg = degrees(g);
  const dh = degrees(h);
  const out: number[][] = [];
  const map: number[] = [];
  const used = Array<boolean>(n).fill(false);
  const go = (v: number) => {
    if (v === n) {
      out.push([...map]);
      return;
    }
    for (let w = 0; w < n; w++) {
      if (used[w] || dg[v] !== dh[w]) continue;
      let ok = true;
      for (let u = 0; u < v && ok; u++) if (ag[v]![u] !== ah[w]![map[u]!]) ok = false;
      if (!ok) continue;
      used[w] = true;
      map[v] = w;
      go(v + 1);
      used[w] = false;
    }
  };
  go(0);
  return out;
}

export function solveIsomorphism(input: IsoInput): IsoResult {
  const { g, h } = input;
  const dg = degrees(g);
  const dh = degrees(h);
  const seq = (d: number[]) => [...d].sort((x, y) => y - x).join(', ');
  const inv = (name: string, a: string | number, b: string | number): IsoInvariant => ({ name, g: String(a), h: String(b), same: String(a) === String(b) });
  const invariants = [
    inv('Vertices', g.vertices.length, h.vertices.length),
    inv('Edges', g.edges.length, h.edges.length),
    inv('Degree sequence', seq(dg), seq(dh)),
    inv('Connected components', components(g), components(h)),
    inv('Triangles', triangles(g), triangles(h)),
  ];
  const bad = invariants.find((i) => !i.same);
  const all = bad ? [] : isomorphisms(g, h);
  const classes = new Map<number, number>();
  for (const d of dg) classes.set(d, (classes.get(d) ?? 0) + 1);
  const pairings = bad ? 0 : [...classes.values()].reduce((p, k) => p * fact(k), 1);
  const mapping = all[0];
  const edgeCheck = mapping
    ? g.edges.map(([a, b]) => {
        const [x, y] = [mapping[a]!, mapping[b]!];
        return { g: `${g.vertices[a]}-${g.vertices[b]}`, h: `${h.vertices[Math.min(x, y)]}-${h.vertices[Math.max(x, y)]}`, ok: h.edges.some(([p, q]) => p === Math.min(x, y) && q === Math.max(x, y)) };
      })
    : [];
  let answer: string;
  if (bad) {
    const what: Record<string, string> = {
      Vertices: 'they have different numbers of vertices',
      Edges: 'they have different numbers of edges',
      'Degree sequence': 'their degree sequences differ',
      'Connected components': 'they have different numbers of connected components',
      Triangles: 'they have different numbers of triangles',
    };
    answer = `G and H are not isomorphic: ${what[bad.name]} (${bad.g} against ${bad.h}).`;
  } else if (mapping) {
    answer = `G and H are isomorphic: ${mapping.map((w, v) => `${g.vertices[v]}→${h.vertices[w]}`).join(', ')} keeps every edge. There ${all.length === 1 ? 'is 1 isomorphism' : `are ${all.length} isomorphisms`} in all.`;
  } else {
    answer = `G and H are not isomorphic, even though every invariant agrees: none of the ${pairings} pairing${pairings === 1 ? '' : 's'} that match degrees keeps every edge.`;
  }
  return { input, invariants, differs: bad?.name, pairings, mapping, count: all.length, edgeCheck, isomorphic: !!mapping, answer };
}
