/**
 * Value iteration on a grid world (a Markov decision process). Cells are empty (.), walls (#),
 * the start (S) or exits with a reward (+1, −1, 10 …). Every move from an ordinary cell earns the
 * step reward; an exit's value is its reward and the episode ends there. With noise p the agent
 * goes the intended way with probability 1 − p and slips to each side with p/2; bumping into a
 * wall or the edge leaves it where it was. Each sweep applies
 *   V(s) ← step + γ · max over moves of Σ P(s′ | s, move) · V(s′)
 * to every ordinary cell at once, until the largest change is below 0.0001. Deterministic, no AI.
 */
import { sig4 } from './thermo';

export type MdpCell = { kind: 'empty' } | { kind: 'wall' } | { kind: 'exit'; reward: number };
export type MdpMove = 'up' | 'right' | 'down' | 'left';

export interface MdpInput {
  grid: MdpCell[][];
  start: [number, number];
  gamma: number;
  step: number;
  noise: number;
}

export interface MdpSweep {
  sweep: number;
  values: (number | null)[][];
  change: number;
}

export interface MdpResult {
  input: MdpInput;
  sweeps: MdpSweep[];
  settled: boolean;
  values: (number | null)[][];
  policy: (MdpMove | null)[][];
  path: [number, number][];
  pathEnds: 'exit' | 'loop' | 'long';
  answer: string;
}

export const MDP_MOVES: MdpMove[] = ['up', 'right', 'down', 'left'];
export const MDP_ARROW: Record<MdpMove, string> = { up: '↑', right: '→', down: '↓', left: '←' };
const DR: Record<MdpMove, [number, number]> = { up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1] };
const SIDES: Record<MdpMove, [MdpMove, MdpMove]> = { up: ['left', 'right'], down: ['left', 'right'], left: ['up', 'down'], right: ['up', 'down'] };
const TOL = 1e-4;
const MAX_SWEEPS = 1000;

const num = (s: string) => Number(s.trim().replace('−', '-'));

export function parseMdp(grid: string, gamma: string, step: string, noise: string): { values?: MdpInput; error?: string } {
  const rows = grid
    .split(/[/\n]+/)
    .map((r) => r.trim())
    .filter(Boolean)
    .map((r) => r.split(/[\s,]+/).filter(Boolean));
  if (!rows.length) return { error: 'Enter the grid, rows separated by "/", such as ". . +1 / S # −1".' };
  if (rows.length > 7 || rows.some((r) => r.length > 7)) return { error: 'Keep the grid to 7 rows and 7 columns at most.' };
  const width = rows[0]!.length;
  if (rows.some((r) => r.length !== width)) return { error: 'Every row needs the same number of cells.' };
  const cells: MdpCell[][] = [];
  let start: [number, number] | null = null;
  let exits = 0;
  for (let i = 0; i < rows.length; i++) {
    const row: MdpCell[] = [];
    for (let j = 0; j < width; j++) {
      const t = rows[i]![j]!;
      if (t === '.' || t === '_') row.push({ kind: 'empty' });
      else if (t === '#' || t.toLowerCase() === 'x') row.push({ kind: 'wall' });
      else if (t.toUpperCase() === 'S') {
        if (start) return { error: 'Mark only one start cell S.' };
        start = [i, j];
        row.push({ kind: 'empty' });
      } else {
        const v = num(t);
        if (!Number.isFinite(v)) return { error: `"${t}" is not a cell. Use . (empty), # (wall), S (start) or a number (an exit with that reward).` };
        exits++;
        row.push({ kind: 'exit', reward: v });
      }
    }
    cells.push(row);
  }
  if (!start) return { error: 'Mark the start cell with S.' };
  if (!exits) return { error: 'Add at least one exit: a cell holding its reward, such as +1 or −1.' };
  const g = num(gamma);
  if (!gamma.trim() || !Number.isFinite(g) || g <= 0 || g > 1) return { error: 'The discount γ must be a number above 0 and at most 1, such as 0.9.' };
  const st = num(step);
  if (!step.trim() || !Number.isFinite(st) || Math.abs(st) > 100) return { error: 'The step reward must be a number from −100 to 100, such as −0.04 or 0.' };
  if (g === 1 && st >= 0) return { error: 'With γ = 1 the step reward must be negative, or the values can grow without limit.' };
  const p = num(noise);
  if (!noise.trim() || !Number.isFinite(p) || p < 0 || p > 1) return { error: 'The noise must be a probability from 0 to 1, such as 0.2.' };
  return { values: { grid: cells, start, gamma: g, step: st, noise: p } };
}

/** Where a move from (i, j) lands: blocked moves stay put. */
function land(grid: MdpCell[][], i: number, j: number, m: MdpMove): [number, number] {
  const [di, dj] = DR[m];
  const a = i + di;
  const b = j + dj;
  if (a < 0 || b < 0 || a >= grid.length || b >= grid[0]!.length || grid[a]![b]!.kind === 'wall') return [i, j];
  return [a, b];
}

/** Expected next value of a move under the noise model. */
export function mdpQ(input: MdpInput, values: (number | null)[][], i: number, j: number, m: MdpMove): number {
  const outcomes: [MdpMove, number][] = [[m, 1 - input.noise], [SIDES[m][0], input.noise / 2], [SIDES[m][1], input.noise / 2]];
  let e = 0;
  for (const [mv, pr] of outcomes) {
    if (!pr) continue;
    const [a, b] = land(input.grid, i, j, mv);
    e += pr * values[a]![b]!;
  }
  return input.step + input.gamma * e;
}

export function solveMdp(input: MdpInput): MdpResult {
  const { grid } = input;
  const H = grid.length;
  const W = grid[0]!.length;
  let V: (number | null)[][] = grid.map((row) => row.map((c) => (c.kind === 'wall' ? null : c.kind === 'exit' ? c.reward : 0)));
  const sweeps: MdpSweep[] = [{ sweep: 0, values: V.map((r) => [...r]), change: 0 }];
  let settled = false;
  for (let k = 1; k <= MAX_SWEEPS; k++) {
    const next = V.map((r) => [...r]);
    let change = 0;
    for (let i = 0; i < H; i++)
      for (let j = 0; j < W; j++) {
        if (grid[i]![j]!.kind !== 'empty') continue;
        const best = Math.max(...MDP_MOVES.map((m) => mdpQ(input, V, i, j, m)));
        change = Math.max(change, Math.abs(best - V[i]![j]!));
        next[i]![j] = best;
      }
    V = next;
    sweeps.push({ sweep: k, values: V.map((r) => [...r]), change });
    if (change < TOL) {
      settled = true;
      break;
    }
  }
  const policy: (MdpMove | null)[][] = grid.map((row, i) =>
    row.map((c, j) => {
      if (c.kind !== 'empty') return null;
      let best: MdpMove = 'up';
      let bq = -Infinity;
      for (const m of MDP_MOVES) {
        const q = mdpQ(input, V, i, j, m);
        if (q > bq + 1e-9) {
          bq = q;
          best = m;
        }
      }
      return best;
    }),
  );
  // Follow the arrows from the start (the intended moves, ignoring slips).
  const path: [number, number][] = [input.start];
  const seen = new Set([input.start.join(',')]);
  let pathEnds: MdpResult['pathEnds'] = 'long';
  let [ci, cj] = input.start;
  for (let n = 0; n < 60; n++) {
    const m = policy[ci]![cj]!;
    [ci, cj] = land(grid, ci, cj, m!);
    path.push([ci, cj]);
    if (grid[ci]![cj]!.kind === 'exit') {
      pathEnds = 'exit';
      break;
    }
    const key = `${ci},${cj}`;
    if (seen.has(key)) {
      pathEnds = 'loop';
      break;
    }
    seen.add(key);
  }
  const [si, sj] = input.start;
  const vs = V[si]![sj]!;
  const last = sweeps[sweeps.length - 1]!;
  const endCell = path[path.length - 1]!;
  const endReward = grid[endCell[0]]![endCell[1]]!;
  const answer =
    (settled ? `Values settle after ${last.sweep} sweep${last.sweep === 1 ? '' : 's'}. ` : `Values have not settled after ${MAX_SWEEPS} sweeps (largest change still ${sig4(last.change)}). `) +
    `V(S) = ${sig4(vs)}; best first move from S: ${MDP_ARROW[policy[si]![sj]!]} ${policy[si]![sj]}. ` +
    (pathEnds === 'exit' && endReward.kind === 'exit'
      ? `Following the arrows reaches the ${sig4(endReward.reward)} exit in ${path.length - 1} move${path.length === 2 ? '' : 's'}.`
      : input.noise > 0
        ? 'Following the arrows without slips never reaches an exit: the best plan waits safely and only moves on when a slip helps.'
        : 'Following the arrows never reaches an exit: the best plan is to stay away from all of them.');
  return { input, sweeps, settled, values: V, policy, path, pathEnds, answer };
}
