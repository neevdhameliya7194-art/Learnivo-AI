/**
 * Prüfer codes of labelled trees (vertices 1..n):
 *   encode: n − 2 times, remove the smallest leaf and write down its neighbour;
 *   decode: degree(v) = 1 + (times v appears); for each code entry join the smallest leaf
 *           (degree 1, not used yet) to it, then join the last two vertices of degree 1.
 * Deterministic, no AI. Cayley's formula: n^(n−2) labelled trees on n vertices.
 */

export const PRUFER_LIMITS = { maxVertices: 12 } as const;

export type PruferMode = 'encode' | 'decode';

export interface PruferInput {
  mode: PruferMode;
  n: number;
  /** encode: the tree's edges, each as [smaller, larger]. */
  edges: [number, number][];
  /** decode: the sequence. */
  code: number[];
}

export interface PruferStep {
  /** The leaf removed (encode) or joined (decode). */
  leaf: number;
  /** Its neighbour: the code entry. */
  other: number;
  /** Code written so far (encode) or code entries used so far (decode). */
  code: number[];
  /** Vertices removed from the tree (encode) or used up as leaves (decode), after this step. */
  gone: number[];
  /** Degrees after this step. */
  degree: number[];
  note: string;
}

export interface PruferResult {
  input: PruferInput;
  n: number;
  /** Edges of the tree, each [smaller, larger], sorted. */
  edges: [number, number][];
  code: number[];
  /** degree[v] for v = 1..n (index 0 unused). */
  degree: number[];
  steps: PruferStep[];
  /** Number of labelled trees on n vertices, n^(n−2). */
  cayley: number;
  answer: string;
}

export const showCode = (code: number[]) => `(${code.join(', ')})`;
export const showEdge = (e: [number, number]) => `${e[0]}–${e[1]}`;

const sortEdges = (edges: [number, number][]) => edges.map(([a, b]) => (a < b ? [a, b] : [b, a]) as [number, number]).sort((x, y) => x[0] - y[0] || x[1] - y[1]);

export function parsePrufer(mode: PruferMode, text: string): { values?: PruferInput; error?: string } {
  const max = PRUFER_LIMITS.maxVertices;
  if (mode === 'decode') {
    const parts = text.replace(/[()[\]{}]/g, ' ').split(/[\s,;]+/).filter(Boolean);
    if (!parts.length) return { error: 'Type a Prüfer sequence, such as 4 4 4 5.' };
    for (const t of parts) if (!/^\d{1,2}$/.test(t)) return { error: `"${t}" is not a vertex number.` };
    if (parts.length > max - 2) return { error: `Use a sequence of at most ${max - 2} numbers (a tree of up to ${max} vertices).` };
    const code = parts.map(Number);
    const n = code.length + 2;
    if (code.some((v) => v < 1 || v > n)) return { error: `Every number must be from 1 to ${n}: a sequence of length ${code.length} describes a tree on ${code.length} + 2 = ${n} vertices.` };
    return { values: { mode, n, edges: [], code } };
  }
  const parts = text.replace(/\s*([-–—])\s*/g, '$1').split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the edges of a tree, such as 1-4, 2-4, 3-4.' };
  const edges: [number, number][] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    const m = /^(\d{1,2})[-–—](\d{1,2})$/.exec(p);
    if (!m) return { error: `"${p}" is not an edge. Write each edge as two vertex numbers, such as 2-4.` };
    const a = Number(m[1]);
    const b = Number(m[2]);
    if (a < 1 || b < 1 || a > max || b > max) return { error: `Number the vertices from 1 up to at most ${max}.` };
    if (a === b) return { error: `${a}-${b} joins a vertex to itself; a tree has no loops.` };
    const key = a < b ? `${a}-${b}` : `${b}-${a}`;
    if (seen.has(key)) return { error: `The edge ${key} is given twice.` };
    seen.add(key);
    edges.push(a < b ? [a, b] : [b, a]);
  }
  const n = Math.max(...edges.flat());
  const used = new Set(edges.flat());
  for (let v = 1; v <= n; v++) if (!used.has(v)) return { error: `Vertex ${v} is missing: label the vertices 1 to ${n} with no gaps.` };
  if (edges.length !== n - 1) return { error: `A tree on ${n} vertices has exactly ${n - 1} edges, not ${edges.length}.` };
  // n − 1 edges on n vertices: a tree exactly when there is no cycle (union-find).
  const parent = Array.from({ length: n + 1 }, (_, i) => i);
  const find = (x: number): number => (parent[x] === x ? x : (parent[x] = find(parent[x]!)));
  for (const [a, b] of edges) {
    const [ra, rb] = [find(a), find(b)];
    if (ra === rb) return { error: 'Those edges contain a cycle, so they do not form a tree.' };
    parent[ra] = rb;
  }
  return { values: { mode, n, edges: sortEdges(edges), code: [] } };
}

function encode(n: number, edges: [number, number][]): { code: number[]; steps: PruferStep[] } {
  const adj = Array.from({ length: n + 1 }, () => new Set<number>());
  for (const [a, b] of edges) {
    adj[a]!.add(b);
    adj[b]!.add(a);
  }
  const degree = adj.map((s) => s.size);
  const gone: number[] = [];
  const code: number[] = [];
  const steps: PruferStep[] = [];
  for (let k = 0; k < n - 2; k++) {
    let leaf = 0;
    for (let v = 1; v <= n; v++) if (!gone.includes(v) && degree[v] === 1) { leaf = v; break; }
    const other = [...adj[leaf]!][0]!;
    adj[leaf]!.delete(other);
    adj[other]!.delete(leaf);
    degree[leaf] = 0;
    degree[other]!--;
    gone.push(leaf);
    code.push(other);
    steps.push({ leaf, other, code: code.slice(), gone: gone.slice(), degree: degree.slice(), note: `The smallest leaf is ${leaf}. Write down its neighbour ${other} and remove ${leaf}. Code so far: ${showCode(code)}.` });
  }
  return { code, steps };
}

function decode(n: number, code: number[]): { edges: [number, number][]; steps: PruferStep[] } {
  const degree = Array.from({ length: n + 1 }, (_, v) => (v === 0 ? 0 : 1));
  for (const v of code) degree[v]!++;
  const edges: [number, number][] = [];
  const gone: number[] = [];
  const steps: PruferStep[] = [];
  for (const [k, other] of code.entries()) {
    let leaf = 0;
    for (let v = 1; v <= n; v++) if (degree[v] === 1) { leaf = v; break; }
    edges.push([leaf, other]);
    degree[leaf] = 0;
    degree[other]!--;
    gone.push(leaf);
    steps.push({ leaf, other, code: code.slice(0, k + 1), gone: gone.slice(), degree: degree.slice(), note: `Entry ${k + 1} is ${other}. The smallest vertex of degree 1 is ${leaf}, so join ${leaf}–${other}; ${leaf} is used up and ${other} now has degree ${degree[other]}.` });
  }
  const last = [];
  for (let v = 1; v <= n; v++) if (degree[v] === 1) last.push(v);
  const [a, b] = last as [number, number];
  edges.push([a, b]);
  degree[a] = 0;
  degree[b] = 0;
  steps.push({ leaf: a, other: b, code: code.slice(), gone: [...gone, a, b], degree: degree.slice(), note: `The sequence is used up. The two vertices left with degree 1, ${a} and ${b}, are joined: ${a}–${b}.` });
  return { edges, steps };
}

export function solvePrufer(input: PruferInput): PruferResult {
  const { mode, n } = input;
  const cayley = n ** (n - 2);
  if (mode === 'encode') {
    const edges = sortEdges(input.edges);
    const degree = Array.from({ length: n + 1 }, () => 0);
    for (const [a, b] of edges) {
      degree[a]!++;
      degree[b]!++;
    }
    const { code, steps } = encode(n, edges);
    if (!steps.length) steps.push({ leaf: 1, other: 2, code: [], gone: [], degree: degree.slice(), note: 'A tree on 2 vertices is a single edge; its Prüfer code is empty.' });
    else {
      const left = [];
      for (let v = 1; v <= n; v++) if (!steps.at(-1)!.gone.includes(v)) left.push(v);
      steps.at(-1)!.note += ` Two vertices are left, ${left.join(' and ')}, so stop.`;
    }
    const answer = `The Prüfer code of this tree on ${n} vertices is ${showCode(code)}. It is one of ${n}^${n - 2} = ${cayley} labelled trees on ${n} vertices.`;
    return { input, n, edges, code, degree, steps, cayley, answer };
  }
  const code = input.code.slice();
  const { edges, steps } = decode(n, code);
  const degree = Array.from({ length: n + 1 }, (_, v) => (v === 0 ? 0 : 1));
  for (const v of code) degree[v]!++;
  const answer = `The sequence ${showCode(code)} gives the tree on ${n} vertices with edges ${sortEdges(edges).map(showEdge).join(', ')}.`;
  return { input, n, edges: sortEdges(edges), code, degree, steps, cayley, answer };
}
