/**
 * Tabular Q-learning on a deterministic grid world (the same grid notation as the value
 * iteration lab: . empty, # wall, S start, a number = an exit with that reward).
 * Each episode starts at S and picks moves ε-greedily (a random move with probability ε, otherwise
 * the move with the largest Q, ties to up, right, down, left). After every move
 *   Q(s, a) ← Q(s, a) + α · (r + γ · max Q(s′, ·) − Q(s, a)),
 * where r is the step reward and an exit's value is its reward (the episode ends there). Bumping
 * into a wall or the edge leaves the agent where it was. Random draws come from a seeded
 * generator (mulberry32), so the same seed always repeats the run. Deterministic, no AI.
 */
import { MDP_MOVES, parseMdp, solveMdp, type MdpCell, type MdpMove } from './mdp';
import { sig4 } from './thermo';

export const QLEARN_LIMITS = { maxEpisodes: 500, maxSteps: 200, maxPath: 60 } as const;

export interface QLearnInput {
  grid: MdpCell[][];
  start: [number, number];
  gamma: number;
  step: number;
  alpha: number;
  epsilon: number;
  episodes: number;
  seed: number;
}

export interface QLearnEpisode {
  /** 1-based episode number. */
  n: number;
  path: [number, number][];
  moves: MdpMove[];
  /** How many of the moves were random (exploring). */
  explored: number;
  /** Total reward collected: step rewards plus the exit reward. */
  total: number;
  endReward: number | null;
  /** Q after this episode: [row][col][move]. */
  q: number[][][];
  firstUpdate: string;
}

export interface QLearnResult {
  input: QLearnInput;
  episodes: QLearnEpisode[];
  q: number[][][];
  policy: (MdpMove | null)[][];
  greedyPath: [number, number][];
  greedyEnds: 'exit' | 'loop';
  greedyReward: number | null;
  /** The optimal values (value iteration, no slip) for comparison. */
  optimal: (number | null)[][];
  optimalPathLength: number;
  /** Largest |max Q − V*| over the cells the greedy path visits. */
  pathGap: number;
  answer: string;
}

const DR: Record<MdpMove, [number, number]> = { up: [-1, 0], right: [0, 1], down: [1, 0], left: [0, -1] };

const mulberry32 = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

const num = (s: string) => Number(s.trim().replace('−', '-'));

export function parseQLearn(grid: string, gamma: string, step: string, alpha: string, epsilon: string, episodes: string, seed: string): { values?: QLearnInput; error?: string } {
  const base = parseMdp(grid, gamma, step, '0');
  if (!base.values) return { error: base.error };
  const a = num(alpha);
  if (!alpha.trim() || !Number.isFinite(a) || a <= 0 || a > 1) return { error: 'The learning rate α must be above 0 and at most 1, such as 0.5.' };
  const e = num(epsilon);
  if (!epsilon.trim() || !Number.isFinite(e) || e < 0 || e > 1) return { error: 'The exploration rate ε must be from 0 to 1, such as 0.2.' };
  const n = num(episodes);
  if (!Number.isInteger(n) || n < 1 || n > QLEARN_LIMITS.maxEpisodes) return { error: `Run 1 to ${QLEARN_LIMITS.maxEpisodes} episodes (a whole number).` };
  const sd = num(seed);
  if (!seed.trim() || !Number.isInteger(sd) || sd < 0 || sd > 1e9) return { error: 'The seed must be a whole number from 0 to 1000000000.' };
  const { grid: g, start, gamma: gm, step: st } = base.values;
  return { values: { grid: g, start, gamma: gm, step: st, alpha: a, epsilon: e, episodes: n, seed: sd } };
}

/** Where a move from (i, j) lands: blocked moves stay put. */
function land(grid: MdpCell[][], i: number, j: number, m: MdpMove): [number, number] {
  const [di, dj] = DR[m];
  const a = i + di;
  const b = j + dj;
  if (a < 0 || b < 0 || a >= grid.length || b >= grid[0]!.length || grid[a]![b]!.kind === 'wall') return [i, j];
  return [a, b];
}

/** The best move by Q (ties to up, right, down, left). */
export function qLearnBest(qs: number[]): number {
  let best = 0;
  for (let k = 1; k < qs.length; k++) if (qs[k]! > qs[best]! + 1e-12) best = k;
  return best;
}

const cellName = (i: number, j: number) => `(${i + 1}, ${j + 1})`;

export function solveQLearn(input: QLearnInput): QLearnResult {
  const { grid, start, gamma, step, alpha, epsilon, episodes, seed } = input;
  const rows = grid.length;
  const cols = grid[0]!.length;
  const q: number[][][] = Array.from({ length: rows }, () => Array.from({ length: cols }, () => [0, 0, 0, 0]));
  const rnd = mulberry32(seed);
  const exitValue = (i: number, j: number) => {
    const c = grid[i]![j]!;
    return c.kind === 'exit' ? c.reward : null;
  };
  const eps: QLearnEpisode[] = [];
  for (let e = 1; e <= episodes; e++) {
    let [i, j] = start;
    const path: [number, number][] = [[i, j]];
    const moves: MdpMove[] = [];
    let explored = 0;
    let total = 0;
    let endReward: number | null = null;
    let firstUpdate = '';
    for (let t = 0; t < QLEARN_LIMITS.maxSteps; t++) {
      let k: number;
      if (rnd() < epsilon) {
        k = Math.floor(rnd() * 4);
        explored++;
      } else k = qLearnBest(q[i]![j]!);
      const m = MDP_MOVES[k]!;
      const [a, b] = land(grid, i, j, m);
      const ex = exitValue(a, b);
      const next = ex ?? Math.max(...q[a]![b]!);
      const old = q[i]![j]![k]!;
      const target = step + gamma * next;
      const nq = old + alpha * (target - old);
      if (!firstUpdate)
        firstUpdate = `Q(${cellName(i, j)}, ${m}) ← ${sig4(old)} + ${sig4(alpha)} × (${sig4(step)} + ${sig4(gamma)} × ${sig4(next)} − ${sig4(old)}) = ${sig4(nq)}${ex !== null ? ` (${cellName(a, b)} is an exit worth ${sig4(ex)})` : ''}.`;
      q[i]![j]![k] = nq;
      moves.push(m);
      total += step;
      i = a;
      j = b;
      path.push([i, j]);
      if (ex !== null) {
        total += ex;
        endReward = ex;
        break;
      }
    }
    eps.push({ n: e, path, moves, explored, total, endReward, q: q.map((r) => r.map((c) => c.slice())), firstUpdate });
  }
  const policy: (MdpMove | null)[][] = grid.map((r, i) => r.map((c, j) => (c.kind === 'empty' ? MDP_MOVES[qLearnBest(q[i]![j]!)]! : null)));
  // Follow the greedy policy from S.
  const greedyPath: [number, number][] = [start];
  let [gi, gj] = start;
  let greedyEnds: 'exit' | 'loop' = 'loop';
  let greedyReward: number | null = null;
  const seen = new Set<string>([`${gi},${gj}`]);
  for (let t = 0; t < QLEARN_LIMITS.maxPath; t++) {
    const [a, b] = land(grid, gi, gj, policy[gi]![gj]!);
    greedyPath.push([a, b]);
    const ex = exitValue(a, b);
    if (ex !== null) {
      greedyEnds = 'exit';
      greedyReward = ex;
      break;
    }
    if (seen.has(`${a},${b}`)) break;
    seen.add(`${a},${b}`);
    gi = a;
    gj = b;
  }
  const vi = solveMdp({ grid, start, gamma, step, noise: 0 });
  const optimal = vi.values;
  const optimalPathLength = vi.pathEnds === 'exit' ? vi.path.length - 1 : NaN;
  let pathGap = 0;
  for (const [a, b] of greedyPath) {
    if (grid[a]![b]!.kind !== 'empty') continue;
    pathGap = Math.max(pathGap, Math.abs(Math.max(...q[a]![b]!) - optimal[a]![b]!));
  }
  const moves = greedyPath.length - 1;
  const answer =
    greedyEnds === 'exit'
      ? `After ${episodes} episode${episodes === 1 ? '' : 's'} the greedy policy goes from S to the ${greedyReward! > 0 ? '+' : ''}${sig4(greedyReward!)} exit in ${moves} move${moves === 1 ? '' : 's'}${Number.isFinite(optimalPathLength) ? (optimalPathLength === moves && vi.path.at(-1)!.join() === greedyPath.at(-1)!.join() ? ', the same as the optimal policy' : `; the optimal policy takes ${optimalPathLength}`) : ''}. Largest gap between max Q and the optimal value along it: ${sig4(pathGap)}.`
      : `After ${episodes} episode${episodes === 1 ? '' : 's'} the greedy policy from S still goes round in a loop: it needs more episodes or more exploration.`;
  return { input, episodes: eps, q, policy, greedyPath, greedyEnds, greedyReward, optimal, optimalPathLength, pathGap, answer };
}

