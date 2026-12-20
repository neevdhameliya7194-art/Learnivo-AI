/**
 * Bipartite matching and Hall's marriage theorem. Each line lists a left vertex and the right
 * vertices it may be matched with. A maximum matching is grown by augmenting paths (Kuhn's
 * algorithm): left vertices are tried in order, and a free right vertex ends a path that flips
 * unmatched and matched edges, so the matching grows by one. Hall's condition (every set S of left
 * vertices has |N(S)| ≥ |S|) is checked over every subset; the largest shortfall, the deficiency d,
 * gives the matching size |L| − d (the defect form of Hall's theorem). König's theorem gives a
 * minimum vertex cover of the same size as the matching. Deterministic, no AI.
 */

export const HALL_LIMITS = { maxSide: 7, maxName: 4 } as const;

export interface HallInput {
  left: string[];
  right: string[];
  /** adj[left vertex] = its right neighbours, in the order typed. */
  adj: Record<string, string[]>;
}

export interface HallStep {
  /** The left vertex being tried. */
  vertex: string;
  /** The augmenting path (left, right, left, …, right), or empty when none was found. */
  path: string[];
  /** Left vertex → right vertex after this step. */
  matching: Record<string, string>;
  note: string;
}

export interface HallRow {
  /** Subset size k. */
  k: number;
  /** A k-set of left vertices with the fewest neighbours. */
  set: string[];
  neighbours: string[];
  ok: boolean;
}

export interface HallResult {
  input: HallInput;
  steps: HallStep[];
  /** Left vertex → right vertex in the final maximum matching. */
  matching: Record<string, string>;
  size: number;
  unmatched: string[];
  /** For each subset size, the subset with the fewest neighbours (first such in order). */
  rows: HallRow[];
  /** The largest |S| − |N(S)| over all subsets (0 when Hall's condition holds). */
  deficiency: number;
  /** A set with the largest shortfall, or null when Hall's condition holds. */
  witness: { set: string[]; neighbours: string[] } | null;
  /** A minimum vertex cover (König's theorem). */
  cover: string[];
  answer: string;
}

export const HALL_EXAMPLES = [
  { label: 'Perfect matching', text: 'A: X Y\nB: X Z\nC: Y W\nD: Z W' },
  { label: 'Hall fails', text: 'A: X\nB: X Y\nC: X\nD: Y Z' },
  { label: 'Path needed', text: 'A: P Q\nB: P\nC: Q R\nD: R S' },
  { label: 'Jobs and workers', text: 'J1: W1 W2\nJ2: W1\nJ3: W2 W3\nJ4: W3\nJ5: W1 W4' },
] as const;

export const showHallSet = (xs: readonly string[]) => `{${xs.join(', ')}}`;

export function parseHall(text: string): { values?: HallInput; error?: string } {
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type one left vertex per line with its neighbours, such as A: X Y.' };
  if (lines.length > HALL_LIMITS.maxSide) return { error: `Use at most ${HALL_LIMITS.maxSide} left vertices.` };
  const left: string[] = [];
  const right: string[] = [];
  const adj: Record<string, string[]> = {};
  const nameOk = (s: string) => new RegExp(`^[A-Za-z][A-Za-z0-9]{0,${HALL_LIMITS.maxName - 1}}$`).test(s);
  for (const line of lines) {
    const m = /^([^:]*):(.*)$/.exec(line);
    if (!m) return { error: `"${line}" needs a colon after the left vertex, such as A: X Y.` };
    const u = m[1]!.trim().toUpperCase();
    if (!nameOk(u)) return { error: `"${m[1]!.trim()}" is not a vertex name. Use a letter followed by up to ${HALL_LIMITS.maxName - 1} letters or digits.` };
    if (adj[u]) return { error: `${u} is listed twice on the left.` };
    const ns = m[2]!
      .split(/[\s,]+/)
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const seen = new Set<string>();
    for (const v of ns) {
      if (!nameOk(v)) return { error: `"${v}" is not a vertex name. Use a letter followed by up to ${HALL_LIMITS.maxName - 1} letters or digits.` };
      if (seen.has(v)) return { error: `${u} lists ${v} twice.` };
      seen.add(v);
      if (!right.includes(v)) right.push(v);
    }
    left.push(u);
    adj[u] = ns;
  }
  for (const v of right) if (left.includes(v)) return { error: `${v} is on both sides. A bipartite graph needs different names on the left and the right.` };
  if (!right.length) return { error: 'There are no edges. List at least one right vertex after a colon.' };
  if (right.length > HALL_LIMITS.maxSide) return { error: `Use at most ${HALL_LIMITS.maxSide} right vertices; there are ${right.length}.` };
  return { values: { left, right, adj } };
}

const pairText = (m: Record<string, string>, left: readonly string[]) =>
  left
    .filter((u) => m[u])
    .map((u) => `${u}–${m[u]}`)
    .join(', ');

export function solveHall(input: HallInput): HallResult {
  const { left, right, adj } = input;
  const owner: Record<string, string> = {}; // right → left
  const steps: HallStep[] = [];
  const current = () => {
    const m: Record<string, string> = {};
    for (const [v, u] of Object.entries(owner)) m[u] = v;
    return m;
  };
  for (const u of left) {
    const seen = new Set<string>();
    // Depth-first search for an augmenting path; returns the path from u, or null.
    const tryFrom = (x: string): string[] | null => {
      for (const v of adj[x]!) {
        if (seen.has(v)) continue;
        seen.add(v);
        if (owner[v] === undefined) return [x, v];
        const rest = tryFrom(owner[v]!);
        if (rest) return [x, v, ...rest];
      }
      return null;
    };
    const path = tryFrom(u);
    let note: string;
    if (!adj[u]!.length) note = `${u} has no neighbours, so it cannot be matched.`;
    else if (!path) {
      const reached = right.filter((v) => seen.has(v));
      note = `${u}: no augmenting path. Every alternating route reaches only ${showHallSet(reached)}, all matched, so ${u} stays unmatched.`;
    } else {
      for (let i = 0; i < path.length; i += 2) owner[path[i + 1]!] = path[i]!;
      const end = path[path.length - 1]!;
      note =
        path.length === 2
          ? `${u}: ${end} is free, so match ${u}–${end}. The matching has ${Object.keys(owner).length} edge${Object.keys(owner).length === 1 ? '' : 's'}.`
          : `${u}: augmenting path ${path.join('–')} ends at the free vertex ${end}. Flip it: ${Array.from({ length: path.length / 2 }, (_, i) => `${path[2 * i]}–${path[2 * i + 1]}`).join(', ')} are now matched. The matching has ${Object.keys(owner).length} edges.`;
    }
    steps.push({ vertex: u, path: path ?? [], matching: current(), note });
  }
  const matching = current();
  const size = Object.keys(matching).length;
  const unmatched = left.filter((u) => !matching[u]);

  // Hall's condition over every non-empty subset of the left side.
  const n = left.length;
  const best: (HallRow & { short: number })[] = [];
  let deficiency = 0;
  let witness: HallResult['witness'] = null;
  for (let mask = 1; mask < 1 << n; mask++) {
    const set = left.filter((_, i) => mask & (1 << i));
    const nb = right.filter((v) => set.some((u) => adj[u]!.includes(v)));
    const k = set.length;
    const short = k - nb.length;
    const prev = best[k];
    if (!prev || nb.length < prev.neighbours.length || (nb.length === prev.neighbours.length && lexLess(set, prev.set, left))) best[k] = { k, set, neighbours: nb, ok: short <= 0, short };
    if (short > deficiency || (short === deficiency && short > 0 && witness && (k < witness.set.length || (k === witness.set.length && lexLess(set, witness.set, left))))) {
      deficiency = short;
      witness = { set, neighbours: nb };
    }
  }
  const rows: HallRow[] = best.filter(Boolean).map(({ k, set, neighbours, ok }) => ({ k, set, neighbours, ok }));

  // König: Z = vertices reachable from unmatched left vertices by alternating paths.
  const zL = new Set<string>(unmatched);
  const zR = new Set<string>();
  const queue = [...unmatched];
  while (queue.length) {
    const u = queue.shift()!;
    for (const v of adj[u]!) {
      if (zR.has(v) || matching[u] === v) continue;
      zR.add(v);
      const w = owner[v];
      if (w !== undefined && !zL.has(w)) {
        zL.add(w);
        queue.push(w);
      }
    }
  }
  const cover = [...left.filter((u) => !zL.has(u)), ...right.filter((v) => zR.has(v))];

  let answer: string;
  if (!unmatched.length) answer = `Every left vertex is matched: ${pairText(matching, left)} (${size} edge${size === 1 ? '' : 's'}). Hall's condition holds: every set of k left vertices has at least k neighbours.`;
  else {
    const w = witness!;
    answer = `The largest matching has ${size} edge${size === 1 ? '' : 's'}${size ? `: ${pairText(matching, left)}` : ''}; ${unmatched.join(', ')} ${unmatched.length === 1 ? 'is' : 'are'} left unmatched. Hall's condition fails: ${showHallSet(w.set)} has ${w.set.length} ${w.set.length === 1 ? 'vertex' : 'vertices'} but only ${w.neighbours.length} neighbour${w.neighbours.length === 1 ? '' : 's'}${w.neighbours.length ? ` ${showHallSet(w.neighbours)}` : ''}, a deficiency of ${deficiency}.`;
  }
  return { input, steps, matching, size, unmatched, rows, deficiency, witness, cover, answer };
}

/** Compares two subsets by the positions of their members in `order`. */
function lexLess(a: readonly string[], b: readonly string[], order: readonly string[]): boolean {
  for (let i = 0; i < Math.min(a.length, b.length); i++) {
    const d = order.indexOf(a[i]!) - order.indexOf(b[i]!);
    if (d) return d < 0;
  }
  return a.length < b.length;
}
