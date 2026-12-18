/**
 * Scheduling a non-linear (static) pipeline from its reservation table:
 *  - forbidden latencies: every distance between two marks in the same row (stage);
 *  - collision vector C = (C_m … C_1), C_i = 1 when latency i is forbidden, m the largest one;
 *  - state diagram: from state S a permitted latency p ≤ m leads to (S >> p) OR C, and any
 *    latency of m + 1 or more leads back to C;
 *  - greedy cycles (always the smallest permitted latency) and the minimum average latency (MAL),
 *    found exactly with Karp's minimum mean cycle algorithm.
 * Deterministic, no AI.
 */

export const RESTABLE_LIMITS = { maxStages: 6, maxCols: 10, minTasks: 2, maxTasks: 6 } as const;

export const RESTABLE_EXAMPLES = [
  { label: 'Three stages, eight slots', table: 'X....X.X; .X.X....; ..X...X.', tasks: '4' },
  { label: 'Two equal cycles', table: 'X...X; .X.X.; ..X..', tasks: '4' },
  { label: 'Forbidden 2 only', table: 'X.X; .X.', tasks: '5' },
  { label: 'Back-to-back marks', table: 'XX..; ..XX', tasks: '4' },
] as const;

export interface ResTableInput {
  /** rows[s][t]: stage s is busy at time t. */
  rows: boolean[][];
  tasks: number;
}

export interface ResEdge {
  from: number;
  to: number;
  latency: number;
  /** "3", or "8+" for the edge that stands for every latency of m + 1 or more. */
  label: string;
}

export interface ResCycle {
  latencies: number[];
  labels: string[];
  states: number[];
  average: number;
  text: string;
}

export interface ResTask {
  name: string;
  start: number;
  /** Latency after the task before it (0 for the first). */
  latency: number;
  /** The state just after this task enters. */
  state: number;
  note: string;
}

export interface ResTableResult {
  input: ResTableInput;
  stages: number;
  cols: number;
  forbidden: number[];
  permitted: number[];
  m: number;
  collision: number;
  /** Bits C_m … C_1, left to right. */
  vector: string;
  states: number[];
  edges: ResEdge[];
  greedy: ResCycle[];
  /** The greedy cycle reached from the initial state. */
  greedyFromStart: ResCycle;
  best: ResCycle;
  mal: number;
  lowerBound: number;
  upperBound: number;
  throughput: number;
  schedule: ResTask[];
  /** grid[s][t] = name of the task using stage s at time t, '' if free. */
  grid: string[][];
  collisions: number;
  answer: string;
}

const sig = (x: number) => String(Number(x.toPrecision(4)));
const andList = (xs: readonly string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);

export function parseResTable(tableText: string, tasksText: string): { values?: ResTableInput; error?: string } {
  const lines = tableText
    .split(/[;\n/]+/)
    .map((l) => l.replace(/\s+/g, ''))
    .filter(Boolean);
  if (!lines.length) return { error: 'Type the reservation table: one row per stage, X for busy and . for free, rows separated by ;.' };
  if (lines.length > RESTABLE_LIMITS.maxStages) return { error: `Use 1 to ${RESTABLE_LIMITS.maxStages} stages (rows).` };
  const rows: boolean[][] = [];
  for (const line of lines) {
    const row: boolean[] = [];
    for (const ch of line) {
      if (/[xX1]/.test(ch)) row.push(true);
      else if (/[.\-_0]/.test(ch)) row.push(false);
      else return { error: `"${ch}" is not allowed in a row. Use X for busy and . for free.` };
    }
    rows.push(row);
  }
  const n = rows[0]!.length;
  for (const [i, row] of rows.entries()) {
    if (row.length !== n) return { error: `Every row needs the same number of time slots: row 1 has ${n} and row ${i + 1} has ${row.length}.` };
  }
  if (n > RESTABLE_LIMITS.maxCols) return { error: `Use 1 to ${RESTABLE_LIMITS.maxCols} time slots per row.` };
  for (const [i, row] of rows.entries()) {
    if (!row.some(Boolean)) return { error: `Stage S${i + 1} is never busy: mark at least one X in each row.` };
  }
  const tasks = Number(tasksText.trim());
  if (!Number.isInteger(tasks) || tasks < RESTABLE_LIMITS.minTasks || tasks > RESTABLE_LIMITS.maxTasks) return { error: `Schedule ${RESTABLE_LIMITS.minTasks} to ${RESTABLE_LIMITS.maxTasks} tasks (a whole number).` };
  return { values: { rows, tasks } };
}

/** The bits C_m … C_1 of a state, left to right. */
export function resStateBits(state: number, m: number): string {
  if (m === 0) return '0';
  let s = '';
  for (let p = m; p >= 1; p--) s += (state >> (p - 1)) & 1 ? '1' : '0';
  return s;
}

/** Forbidden latencies of a reservation table: distances between marks in the same row. */
export function resForbidden(rows: readonly (readonly boolean[])[]): number[] {
  const f = new Set<number>();
  for (const row of rows) {
    const at = row.flatMap((b, t) => (b ? [t] : []));
    for (let i = 0; i < at.length; i++) for (let j = i + 1; j < at.length; j++) f.add(at[j]! - at[i]!);
  }
  return [...f].sort((a, b) => a - b);
}

/** Next state after starting a new task with latency p from state s (p > m means "m + 1 or more"). */
export function resNext(s: number, p: number, collision: number, m: number): number {
  return p > m ? collision : (s >> p) | collision;
}

export function solveResTable(input: ResTableInput): ResTableResult {
  const { rows, tasks } = input;
  const stages = rows.length;
  const cols = rows[0]!.length;
  const forbidden = resForbidden(rows);
  const m = forbidden.length ? forbidden.at(-1)! : 0;
  const collision = forbidden.reduce((acc, f) => acc | (1 << (f - 1)), 0);
  const vector = resStateBits(collision, m);
  const permitted = Array.from({ length: m }, (_, i) => i + 1).filter((p) => !forbidden.includes(p));
  const allowed = (s: number) => [...Array.from({ length: m }, (_, i) => i + 1).filter((p) => !((s >> (p - 1)) & 1)), m + 1];
  const labelOf = (p: number) => (p > m ? `${m + 1}+` : String(p));

  // Reachable states, in the order they are found.
  const states = [collision];
  const edges: ResEdge[] = [];
  for (let i = 0; i < states.length; i++) {
    const s = states[i]!;
    for (const p of allowed(s)) {
      const t = resNext(s, p, collision, m);
      if (!states.includes(t)) states.push(t);
      edges.push({ from: s, to: t, latency: p, label: labelOf(p) });
    }
  }

  const cycleOf = (stateSeq: number[], lats: number[]): ResCycle => {
    const average = lats.reduce((a, b) => a + b, 0) / lats.length;
    const labels = lats.map(String);
    return { latencies: lats, labels, states: stateSeq, average, text: `(${labels.join(', ')})` };
  };

  // Greedy: always the smallest permitted latency. Every state has one greedy edge, so each
  // walk ends in a cycle; collect the distinct ones.
  const greedyStep = (s: number) => allowed(s)[0]!;
  const walkGreedy = (from: number): ResCycle => {
    const seen: number[] = [];
    let s = from;
    while (!seen.includes(s)) {
      seen.push(s);
      s = resNext(s, greedyStep(s), collision, m);
    }
    const cyc = seen.slice(seen.indexOf(s));
    return cycleOf(cyc, cyc.map(greedyStep));
  };
  const greedy: ResCycle[] = [];
  const greedyKeys = new Set<string>();
  for (const s of states) {
    const g = walkGreedy(s);
    const key = [...g.states].sort((a, b) => a - b).join(',');
    if (!greedyKeys.has(key)) {
      greedyKeys.add(key);
      greedy.push(g);
    }
  }
  const greedyFromStart = walkGreedy(collision);

  // Minimum mean cycle (Karp). Between two states only the smallest latency matters.
  const n = states.length;
  const idx = new Map(states.map((s, i) => [s, i]));
  const w: (number | null)[][] = Array.from({ length: n }, () => Array<number | null>(n).fill(null));
  for (const e of edges) {
    const a = idx.get(e.from)!;
    const b = idx.get(e.to)!;
    if (w[a]![b] === null || e.latency < w[a]![b]!) w[a]![b] = e.latency;
  }
  const INF = Number.POSITIVE_INFINITY;
  const D: number[][] = [Array.from({ length: n }, (_, v) => (v === 0 ? 0 : INF))];
  for (let k = 1; k <= n; k++) {
    const row = Array<number>(n).fill(INF);
    for (let u = 0; u < n; u++) {
      const du = D[k - 1]![u]!;
      if (du === INF) continue;
      for (let v = 0; v < n; v++) {
        const wt = w[u]![v];
        if (wt != null && du + wt < row[v]!) row[v] = du + wt;
      }
    }
    D.push(row);
  }
  // λ = min over v of max over k of (D_n(v) − D_k(v)) / (n − k), kept as a fraction num/den.
  let bestNum = INF;
  let bestDen = 1;
  for (let v = 0; v < n; v++) {
    if (D[n]![v] === INF) continue;
    let wNum = -INF;
    let wDen = 1;
    for (let k = 0; k < n; k++) {
      if (D[k]![v] === INF) continue;
      const num = D[n]![v]! - D[k]![v]!;
      const den = n - k;
      if (wNum === -INF || num * wDen > wNum * den) {
        wNum = num;
        wDen = den;
      }
    }
    if (bestNum === INF || wNum * bestDen < bestNum * wDen) {
      bestNum = wNum;
      bestDen = wDen;
    }
  }
  const mal = bestNum / bestDen;
  // A cycle with that mean: with reduced weights w·den − num there is no negative cycle, and
  // after Bellman–Ford every edge of a minimum mean cycle is tight (d[u] + w' = d[v]).
  const d = Array<number>(n).fill(0);
  for (let it = 0; it < n; it++) {
    for (let u = 0; u < n; u++)
      for (let v = 0; v < n; v++) {
        const wt = w[u]![v];
        if (wt != null && d[u]! + wt * bestDen - bestNum < d[v]!) d[v] = d[u]! + wt * bestDen - bestNum;
      }
  }
  const tight = (u: number, v: number) => w[u]![v] !== null && d[u]! + w[u]![v]! * bestDen - bestNum === d[v]!;
  let cyc: number[] = [];
  const colour = Array<number>(n).fill(0);
  const stack: number[] = [];
  const dfs = (u: number): boolean => {
    colour[u] = 1;
    stack.push(u);
    for (let v = 0; v < n; v++) {
      if (!tight(u, v)) continue;
      if (colour[v] === 1) {
        cyc = stack.slice(stack.indexOf(v));
        return true;
      }
      if (colour[v] === 0 && dfs(v)) return true;
    }
    stack.pop();
    colour[u] = 2;
    return false;
  };
  for (let s = 0; s < n && !cyc.length; s++) if (colour[s] === 0) dfs(s);
  // Start the cycle at the state found first (the initial state when it is on the cycle).
  const first = cyc.indexOf(Math.min(...cyc));
  cyc = [...cyc.slice(first), ...cyc.slice(0, first)];
  const best = cycleOf(
    cyc.map((i) => states[i]!),
    cyc.map((u, i) => w[u]![cyc[(i + 1) % cyc.length]!]!),
  );

  // Schedule: the fewest steps from the initial state onto the best cycle, then round the cycle.
  const onCycle = new Set(best.states);
  const prefix: number[] = [];
  if (!onCycle.has(collision)) {
    const prev = new Map<number, { s: number; p: number }>();
    const queue = [collision];
    const seen = new Set([collision]);
    let hit: number | null = null;
    while (queue.length && hit === null) {
      const s = queue.shift()!;
      for (const p of allowed(s)) {
        const t = resNext(s, p, collision, m);
        if (seen.has(t)) continue;
        seen.add(t);
        prev.set(t, { s, p });
        if (onCycle.has(t)) {
          hit = t;
          break;
        }
        queue.push(t);
      }
    }
    for (let t = hit!; t !== collision; t = prev.get(t)!.s) prefix.unshift(prev.get(t)!.p);
  }
  let pos = 0;
  {
    let s = collision;
    for (const p of prefix) s = resNext(s, p, collision, m);
    pos = best.states.indexOf(s);
  }
  const lats: number[] = [];
  for (let i = 0; i < tasks - 1; i++) {
    if (i < prefix.length) lats.push(prefix[i]!);
    else {
      lats.push(best.latencies[pos]!);
      pos = (pos + 1) % best.latencies.length;
    }
  }
  const schedule: ResTask[] = [];
  let state = collision;
  let start = 0;
  for (let i = 0; i < tasks; i++) {
    const name = String.fromCharCode(65 + i);
    if (i === 0) {
      schedule.push({ name, start: 0, latency: 0, state, note: `${name} enters at time 0. The state is the collision vector ${vector}: ${permitted.length ? `latenc${permitted.length === 1 ? 'y' : 'ies'} ${andList(permitted.map(String))} ${permitted.length === 1 ? 'is' : 'are'} allowed next, or any of ${m + 1} or more` : `any latency of ${m + 1} or more is allowed next`}.` });
      continue;
    }
    const p = lats[i - 1]!;
    const before = state;
    state = resNext(before, p, collision, m);
    start += p;
    const how = p > m ? `${p} is more than ${m}, so every earlier task is far enough ahead and the state goes back to ${vector}` : `${resStateBits(before, m)} shifted right ${p} gives ${resStateBits(before >> p, m)}; OR with ${vector} gives ${resStateBits(state, m)}`;
    schedule.push({ name, start, latency: p, state, note: `${name} enters ${p} cycle${p === 1 ? '' : 's'} after ${String.fromCharCode(64 + i)}, at time ${start}. ${how}.` });
  }
  const width = start + cols;
  const grid = Array.from({ length: stages }, () => Array<string>(width).fill(''));
  let collisions = 0;
  for (const tk of schedule)
    rows.forEach((row, sIdx) =>
      row.forEach((busy, t) => {
        if (!busy) return;
        const cell = grid[sIdx]![tk.start + t]!;
        if (cell) collisions++;
        grid[sIdx]![tk.start + t] = cell + tk.name;
      }),
    );

  const lowerBound = Math.max(...rows.map((r) => r.filter(Boolean).length));
  const upperBound = forbidden.length + 1;
  const throughput = 1 / mal;
  const answer = m
    ? `Forbidden latenc${forbidden.length === 1 ? 'y' : 'ies'} ${andList(forbidden.map(String))}, so the collision vector is ${vector}. The best cycle ${best.text} gives a minimum average latency (MAL) of ${sig(mal)}: one new task every ${sig(mal)} cycles on average.`
    : `No latency is forbidden: each stage is used only once per task, so a new task can start every cycle and the MAL is 1.`;
  return { input, stages, cols, forbidden, permitted, m, collision, vector, states, edges, greedy, greedyFromStart, best, mal, lowerBound, upperBound, throughput, schedule, grid, collisions, answer };
}
