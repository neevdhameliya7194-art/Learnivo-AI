/**
 * Vertex cover and independent set on a small graph: the exact answer by trying every set of
 * vertices, the matching method that is never more than twice as big, and a largest matching as
 * a lower bound. Deterministic, no AI.
 */

export const VCOVER_LIMITS = { maxVertices: 10, maxEdges: 24 } as const;

export interface VcoverInput {
  names: string[];
  /** Pairs of positions in names, smaller first. */
  edges: [number, number][];
}

export interface VcoverStep {
  /** The edge looked at, or null for the start. */
  edge: number | null;
  taken: boolean;
  /** Vertices in the cover so far. */
  cover: number[];
  note: string;
}

export interface VcoverResult {
  input: VcoverInput;
  /** One smallest cover, and the vertices left out of it. */
  best: number[];
  rest: number[];
  /** How many smallest covers there are. */
  ways: number;
  steps: VcoverStep[];
  quick: number[];
  /** Edges in a largest matching. */
  matching: number;
  bipartite: boolean;
  answer: string;
}

export const VCOVER_EXAMPLES: { label: string; edges: string }[] = [
  { label: 'Six rooms', edges: 'A-B B-C C-D D-E E-F B-E' },
  { label: 'Star', edges: 'A-B A-C A-D A-E A-F' },
  { label: 'Ring of five', edges: 'A-B B-C C-D D-E E-A' },
  { label: 'Petersen graph', edges: 'A-B B-C C-D D-E E-A A-F B-G C-H D-I E-J F-H H-J J-G G-I I-F' },
];

export function parseVcover(text: string): { values?: VcoverInput; error?: string } {
  const parts = text.toUpperCase().split(/[\s,]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the edges, such as A-B B-C.' };
  const seen = new Set<string>();
  const pairs: [string, string][] = [];
  for (const p of parts) {
    const m = /^([A-Z0-9])[-–]?([A-Z0-9])$/.exec(p);
    if (!m) return { error: `"${p}" is not an edge. Use one letter or digit for each vertex, such as A-B.` };
    const [a, b] = [m[1]!, m[2]!].sort() as [string, string];
    if (a === b) return { error: `The edge ${a}-${b} joins a vertex to itself.` };
    if (seen.has(a + b)) return { error: `The edge ${a}-${b} is there twice.` };
    seen.add(a + b);
    pairs.push([a, b]);
  }
  if (pairs.length > VCOVER_LIMITS.maxEdges) return { error: `Use at most ${VCOVER_LIMITS.maxEdges} edges.` };
  const names = [...new Set(pairs.flat())].sort();
  if (names.length > VCOVER_LIMITS.maxVertices) return { error: `Use at most ${VCOVER_LIMITS.maxVertices} vertices.` };
  return { values: { names, edges: pairs.map(([a, b]) => [names.indexOf(a), names.indexOf(b)]) } };
}

/** The edges that have neither end in the set. */
export function vcoverMissed(input: VcoverInput, set: readonly number[]): [number, number][] {
  return input.edges.filter(([a, b]) => !set.includes(a) && !set.includes(b));
}

function largestMatching(edges: [number, number][], from = 0, used = 0): number {
  let most = 0;
  for (let i = from; i < edges.length; i++) {
    const bits = (1 << edges[i]![0]) | (1 << edges[i]![1]);
    if (!(used & bits)) most = Math.max(most, 1 + largestMatching(edges, i + 1, used | bits));
  }
  return most;
}

function isBipartite({ names, edges }: VcoverInput): boolean {
  const side: number[] = names.map(() => -1);
  for (const start of names.keys()) {
    if (side[start] !== -1) continue;
    side[start] = 0;
    const queue = [start];
    for (const v of queue) {
      for (const [a, b] of edges) {
        if (a !== v && b !== v) continue;
        const w = a === v ? b : a;
        if (side[w] === -1) {
          side[w] = 1 - side[v]!;
          queue.push(w);
        } else if (side[w] === side[v]) return false;
      }
    }
  }
  return true;
}

export function solveVcover(input: VcoverInput): VcoverResult {
  const { names, edges } = input;
  const n = names.length;
  const members = (mask: number) => names.map((_, i) => i).filter((i) => mask & (1 << i));
  let best = names.map((_, i) => i);
  let ways = 0;
  for (let mask = 0; mask < 1 << n; mask++) {
    const set = members(mask);
    if (set.length > best.length || edges.some(([a, b]) => !(mask & ((1 << a) | (1 << b))))) continue;
    ways = set.length < best.length ? 1 : ways + 1;
    // Among equals, keep the first in alphabetical order.
    if (set.length < best.length || set.join() < best.join()) best = set;
  }
  const list = (s: number[]) => s.map((i) => names[i]).join(', ');
  const cover: number[] = [];
  const steps: VcoverStep[] = [{ edge: null, taken: false, cover: [], note: 'Go through the edges in the order typed. Take both ends of every edge that is not covered yet.' }];
  for (const [i, [a, b]] of edges.entries()) {
    const by = [a, b].filter((v) => cover.includes(v));
    if (!by.length) cover.push(a, b);
    const name = `${names[a]}-${names[b]}`;
    steps.push({ edge: i, taken: !by.length, cover: cover.slice(), note: by.length ? `${name} is covered already by ${by.map((v) => names[v]).join(' and ')}. Skip it.` : `${name} is not covered. Take both ${names[a]} and ${names[b]}.` });
  }
  const rest = names.map((_, i) => i).filter((i) => !best.includes(i));
  return {
    input,
    best,
    rest,
    ways,
    steps,
    quick: cover,
    matching: largestMatching(edges),
    bipartite: isBipartite(input),
    answer: `The smallest vertex cover has ${best.length} ${best.length === 1 ? 'vertex' : 'vertices'}: ${list(best)}. The other ${rest.length} (${list(rest)}) ${rest.length === 1 ? 'is' : 'form'} a largest independent set.`,
  };
}
