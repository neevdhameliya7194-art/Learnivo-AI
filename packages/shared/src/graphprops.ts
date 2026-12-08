/**
 * Properties of a small simple undirected graph: degrees and the handshake lemma, components,
 * Euler trail or circuit (with one found by Hierholzer's method), Hamiltonian cycle, bipartite
 * check (two parts or an odd cycle) and the chromatic number with a colouring. Exact search on
 * at most 10 vertices. Deterministic, no AI.
 */

export const GP_LIMITS = { maxVertices: 10, maxEdges: 45 } as const;

export interface SimpleGraph {
  vertices: string[];
  /** Index pairs, a < b, no repeats, no loops. */
  edges: [number, number][];
}

/** "A-B, B-C, C-A" (commas, semicolons or new lines). A name on its own, like "D", is an isolated vertex. */
export function parseSimpleGraph(text: string): { graph?: SimpleGraph; error?: string } {
  const parts = text.split(/[\n,;]+/).map((p) => p.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Type the edges, like A-B, B-C, C-A.' };
  const names: string[] = [];
  const idx = (raw: string) => {
    const name = raw.toUpperCase();
    if (!names.includes(name)) names.push(name);
    return names.indexOf(name);
  };
  const edges: [number, number][] = [];
  const seen = new Set<string>();
  for (const p of parts) {
    if (/^[A-Za-z0-9]{1,3}$/.test(p)) {
      idx(p);
      continue;
    }
    const m = /^([A-Za-z0-9]{1,3})\s*(?:-|–|—|\s)\s*([A-Za-z0-9]{1,3})$/.exec(p);
    if (!m) return { error: `"${p.slice(0, 20)}" is not an edge. Write it like A-B.` };
    const [a, b] = [idx(m[1]!), idx(m[2]!)];
    if (a === b) return { error: `${names[a]}-${names[b]} joins a vertex to itself. A simple graph has no loops.` };
    const key = `${Math.min(a, b)}|${Math.max(a, b)}`;
    if (seen.has(key)) return { error: `${names[a]}-${names[b]} is listed twice. A simple graph has no repeated edges.` };
    seen.add(key);
    edges.push([Math.min(a, b), Math.max(a, b)]);
  }
  if (names.length > GP_LIMITS.maxVertices) return { error: `Use at most ${GP_LIMITS.maxVertices} vertices (you have ${names.length}).` };
  // Vertices in natural order; edges re-indexed to match.
  const sorted = [...names].sort((x, y) => x.localeCompare(y, 'en', { numeric: true }));
  const map = names.map((n) => sorted.indexOf(n));
  const remapped = edges.map(([a, b]): [number, number] => [Math.min(map[a]!, map[b]!), Math.max(map[a]!, map[b]!)]);
  return { graph: { vertices: sorted, edges: remapped } };
}

export interface GraphProps {
  vertexCount: number;
  edgeCount: number;
  degrees: number[];
  handshake: string;
  oddVertices: string[];
  components: string[][];
  connected: boolean;
  kinds: string[];
  euler: { kind: 'circuit' | 'trail' | 'none'; reason: string; walk: string[] | null };
  hamilton: { cycle: string[] | null; reason: string };
  bipartite: { yes: boolean; parts: [string[], string[]] | null; oddCycle: string[] | null; reason: string };
  chromatic: { number: number; colours: number[]; classes: string[][]; reason: string };
}

export function graphProps(g: SimpleGraph): GraphProps {
  const n = g.vertices.length;
  const name = (i: number) => g.vertices[i]!;
  const adj: number[][] = Array.from({ length: n }, () => []);
  for (const [a, b] of g.edges) {
    adj[a]!.push(b);
    adj[b]!.push(a);
  }
  adj.forEach((list) => list.sort((x, y) => x - y));
  const has = (a: number, b: number) => adj[a]!.includes(b);
  const degrees = adj.map((l) => l.length);
  const m = g.edges.length;
  const odd = degrees.map((d, i) => (d % 2 ? i : -1)).filter((i) => i >= 0);

  // Components by depth-first search.
  const comp = Array<number>(n).fill(-1);
  const components: number[][] = [];
  for (let s = 0; s < n; s++) {
    if (comp[s] !== -1) continue;
    const members: number[] = [];
    const stack = [s];
    comp[s] = components.length;
    while (stack.length) {
      const v = stack.pop()!;
      members.push(v);
      for (const w of adj[v]!) if (comp[w] === -1) {
        comp[w] = components.length;
        stack.push(w);
      }
    }
    components.push(members.sort((x, y) => x - y));
  }
  const connected = components.length === 1;

  // Euler: all the edges must lie in one component (isolated vertices do not matter).
  const withEdges = components.filter((c) => c.some((v) => degrees[v]! > 0));
  let euler: GraphProps['euler'];
  if (m === 0) euler = { kind: 'none', reason: 'There are no edges to walk along.', walk: null };
  else if (withEdges.length > 1) euler = { kind: 'none', reason: 'The edges lie in more than one component, so no single walk can use them all.', walk: null };
  else if (odd.length !== 0 && odd.length !== 2) euler = { kind: 'none', reason: `${odd.length} vertices have odd degree (${odd.map(name).join(', ')}). An Euler trail needs exactly 0 or 2.`, walk: null };
  else {
    // Hierholzer's method, always taking the smallest unused neighbour.
    const used = new Set<string>();
    const key = (a: number, b: number) => `${Math.min(a, b)}|${Math.max(a, b)}`;
    const start = odd.length === 2 ? odd[0]! : withEdges[0]![0]!;
    const stack = [start];
    const walk: number[] = [];
    while (stack.length) {
      const v = stack[stack.length - 1]!;
      const next = adj[v]!.find((w) => !used.has(key(v, w)));
      if (next === undefined) walk.push(stack.pop()!);
      else {
        used.add(key(v, next));
        stack.push(next);
      }
    }
    walk.reverse();
    euler =
      odd.length === 0
        ? { kind: 'circuit', reason: 'Every vertex has even degree and the edges are connected, so there is an Euler circuit.', walk: walk.map(name) }
        : { kind: 'trail', reason: `Exactly two vertices have odd degree (${odd.map(name).join(' and ')}), so there is an Euler trail between them but no Euler circuit.`, walk: walk.map(name) };
  }

  // Hamiltonian cycle by backtracking from the first vertex.
  let hamCycle: number[] | null = null;
  if (n >= 3 && connected && degrees.every((d) => d >= 2)) {
    const path = [0];
    const inPath = Array<boolean>(n).fill(false);
    inPath[0] = true;
    const extend = (): boolean => {
      if (path.length === n) return has(path[n - 1]!, 0);
      for (const w of adj[path[path.length - 1]!]!) {
        if (inPath[w]) continue;
        inPath[w] = true;
        path.push(w);
        if (extend()) return true;
        path.pop();
        inPath[w] = false;
      }
      return false;
    };
    if (extend()) hamCycle = [...path, 0];
  }
  const hamilton: GraphProps['hamilton'] = hamCycle
    ? { cycle: hamCycle.map(name), reason: 'A cycle through every vertex exactly once exists.' }
    : {
        cycle: null,
        reason:
          n < 3
            ? 'A Hamiltonian cycle needs at least 3 vertices.'
            : !connected
              ? 'The graph is not connected, so no cycle can visit every vertex.'
              : degrees.some((d) => d < 2)
                ? `${name(degrees.findIndex((d) => d < 2))} has degree less than 2, so a cycle cannot pass through it.`
                : 'Every way of visiting all the vertices once was tried, and none closes into a cycle.',
      };

  // Bipartite: two-colour by breadth-first search; a clash gives an odd cycle.
  const side = Array<number>(n).fill(-1);
  const parent = Array<number>(n).fill(-1);
  let oddCycle: number[] | null = null;
  for (let s = 0; s < n && !oddCycle; s++) {
    if (side[s] !== -1) continue;
    side[s] = 0;
    const queue = [s];
    while (queue.length && !oddCycle) {
      const v = queue.shift()!;
      for (const w of adj[v]!) {
        if (side[w] === -1) {
          side[w] = 1 - side[v]!;
          parent[w] = v;
          queue.push(w);
        } else if (side[w] === side[v]) {
          // Walk both ends up to their meeting point.
          const up = (x: number) => {
            const chain = [x];
            while (parent[chain[chain.length - 1]!] !== -1) chain.push(parent[chain[chain.length - 1]!]!);
            return chain;
          };
          const [pv, pw] = [up(v), up(w)];
          const meet = pv.find((x) => pw.includes(x))!;
          oddCycle = [...pv.slice(0, pv.indexOf(meet) + 1), ...pw.slice(0, pw.indexOf(meet)).reverse()];
          oddCycle.push(oddCycle[0]!);
          break;
        }
      }
    }
  }
  const bipartite: GraphProps['bipartite'] = oddCycle
    ? { yes: false, parts: null, oddCycle: oddCycle.map(name), reason: `It contains a cycle of odd length (${oddCycle.length - 1}), and an odd cycle cannot be split into two sides.` }
    : {
        yes: true,
        parts: [g.vertices.filter((_, i) => side[i] === 0), g.vertices.filter((_, i) => side[i] === 1)],
        oddCycle: null,
        reason: 'The vertices split into two sides with every edge going across.',
      };

  // Chromatic number: try k = 1, 2, … with backtracking.
  let colours: number[] = [];
  let chi = 0;
  for (let k = 1; k <= Math.max(n, 1); k++) {
    const c = Array<number>(n).fill(-1);
    const place = (v: number): boolean => {
      if (v === n) return true;
      // Symmetry: vertex v never needs a colour above the highest used so far + 1.
      const limit = Math.min(k, Math.max(-1, ...c.slice(0, v)) + 2);
      for (let col = 0; col < limit; col++) {
        if (adj[v]!.some((w) => c[w] === col)) continue;
        c[v] = col;
        if (place(v + 1)) return true;
        c[v] = -1;
      }
      return false;
    };
    if (place(0)) {
      chi = k;
      colours = c;
      break;
    }
  }
  const classes = Array.from({ length: chi }, (_, col) => g.vertices.filter((_, i) => colours[i] === col));
  const complete = n >= 1 && m === (n * (n - 1)) / 2;
  const chromaticReason =
    m === 0
      ? 'No edges, so one colour is enough.'
      : chi === 2
        ? 'The graph is bipartite and has an edge, so exactly 2 colours are needed.'
        : complete
          ? `Every pair of vertices is joined, so all ${n} need different colours.`
          : `${chi} colours work, and a search shows that ${chi - 1} do not.`;

  const kinds: string[] = [];
  if (complete && n >= 2) kinds.push(`a complete graph K${n}`);
  if (connected && m === n - 1 && n >= 1) kinds.push('a tree (connected with V − 1 edges)');
  if (n >= 3 && connected && m === n && degrees.every((d) => d === 2)) kinds.push(`a cycle C${n}`);
  if (n >= 1 && degrees.every((d) => d === degrees[0]) && m > 0) kinds.push(`a ${degrees[0]}-regular graph`);

  return {
    vertexCount: n,
    edgeCount: m,
    degrees,
    handshake: `Sum of degrees = ${degrees.join(' + ')} = ${degrees.reduce((a, b) => a + b, 0)} = 2 × ${m} edges`,
    oddVertices: odd.map(name),
    components: components.map((c) => c.map(name)),
    connected,
    kinds,
    euler,
    hamilton,
    bipartite,
    chromatic: { number: chi, colours, classes, reason: chromaticReason },
  };
}
