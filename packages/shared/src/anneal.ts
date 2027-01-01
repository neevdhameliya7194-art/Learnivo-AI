/**
 * Simulated annealing by hand (minimising a cost): each move proposes a new cost, and the
 * Metropolis rule decides. With Δ = new − current, a move with Δ ≤ 0 is always taken; an uphill
 * move is taken with probability p = e^(−Δ/T), here when the given random number u < p. After
 * every move the temperature cools geometrically, T ← αT. The random numbers are typed in, so
 * the run is deterministic. No AI.
 */

export const ANNEAL_LIMITS = { maxMoves: 10, maxCost: 10000, maxTemp: 10000 } as const;

export interface AnnealMove {
  /** Cost of the proposed neighbour. */
  cost: number;
  /** Random number in [0, 1) used if the move is uphill. */
  u: number;
}

export interface AnnealInput {
  start: number;
  temp: number;
  alpha: number;
  moves: AnnealMove[];
}

export interface AnnealRow {
  step: number;
  /** Temperature at which this move is judged. */
  temp: number;
  from: number;
  candidate: number;
  delta: number;
  /** Acceptance probability: 1 for Δ ≤ 0, else e^(−Δ/T). */
  p: number;
  u: number;
  accepted: boolean;
  uphill: boolean;
  /** Current cost after the move. */
  current: number;
  /** Lowest cost held so far. */
  best: number;
  text: string;
}

export interface AnnealResult {
  input: AnnealInput;
  rows: AnnealRow[];
  finalCost: number;
  best: number;
  accepted: number;
  uphillAccepted: number;
  /** Temperature after the last move has cooled it. */
  finalTemp: number;
  answer: string;
}

const sig = (v: number) => (Math.abs(v) < 5e-10 ? '0' : String(Number(v.toPrecision(4))).replace('-', '−'));
/** A probability in a sentence: tiny ones are not shown as a misleading 0. */
const isP = (p: number) => (p < 0.0001 ? '< 0.0001' : `= ${sig(p)}`);
const NUM = /^[-+]?(\d+\.?\d*|\.\d+)$/;
const num = (text: string) => {
  const t = text.trim().replace(/[−–]/g, '-');
  return NUM.test(t) ? Number(t) : undefined;
};

/** Metropolis acceptance probability for a change Δ in cost at temperature T. */
export function annealProbability(delta: number, temp: number): number {
  return delta <= 0 ? 1 : Math.exp(-delta / temp);
}

export function parseAnneal(start: string, temp: string, alpha: string, moves: string): { values?: AnnealInput; error?: string } {
  const s = num(start);
  if (s === undefined) return { error: 'Type the starting cost as a number, such as 20.' };
  if (Math.abs(s) > ANNEAL_LIMITS.maxCost) return { error: `Keep every cost between −${ANNEAL_LIMITS.maxCost} and ${ANNEAL_LIMITS.maxCost}.` };
  const t = num(temp);
  if (t === undefined || t <= 0) return { error: 'Type the starting temperature as a number above 0, such as 10.' };
  if (t > ANNEAL_LIMITS.maxTemp) return { error: `Keep the temperature at ${ANNEAL_LIMITS.maxTemp} or less.` };
  const a = num(alpha);
  if (a === undefined || a <= 0 || a > 1) return { error: 'Type the cooling factor α as a number above 0 and at most 1, such as 0.9.' };
  const pieces = moves
    .split(/[;\n]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (pieces.length === 0) return { error: 'Type at least one move as the new cost and a random number, such as 17 0.5.' };
  if (pieces.length > ANNEAL_LIMITS.maxMoves) return { error: `Use at most ${ANNEAL_LIMITS.maxMoves} moves.` };
  const list: AnnealMove[] = [];
  for (const piece of pieces) {
    const parts = piece.split(/[\s,]+/).filter(Boolean);
    const cost = parts.length === 2 ? num(parts[0]!) : undefined;
    const u = parts.length === 2 ? num(parts[1]!) : undefined;
    if (cost === undefined || u === undefined) return { error: `"${piece}" is not a move. Type the new cost, then a random number from 0 to 1, such as 17 0.5.` };
    if (Math.abs(cost) > ANNEAL_LIMITS.maxCost) return { error: `Keep every cost between −${ANNEAL_LIMITS.maxCost} and ${ANNEAL_LIMITS.maxCost}.` };
    if (u < 0 || u >= 1) return { error: 'A random number must be at least 0 and below 1.' };
    list.push({ cost, u });
  }
  return { values: { start: s, temp: t, alpha: a, moves: list } };
}

export function solveAnneal(input: AnnealInput): AnnealResult {
  let current = input.start;
  let best = input.start;
  let temp = input.temp;
  let accepted = 0;
  let uphillAccepted = 0;
  const rows: AnnealRow[] = [];
  input.moves.forEach((move, i) => {
    const from = current;
    const delta = move.cost - current;
    const p = annealProbability(delta, temp);
    const uphill = delta > 0;
    const take = !uphill || move.u < p;
    const head = `Move ${i + 1} at T = ${sig(temp)}: ${sig(from)} → ${sig(move.cost)}, Δ = ${sig(delta)}`;
    let text: string;
    if (!uphill) text = `${head} ≤ 0, so accept.`;
    else if (take) text = `${head}, p = e^(−${sig(delta)}/${sig(temp)}) ${isP(p)}; u = ${sig(move.u)} < p, so accept the worse cost.`;
    else text = `${head}, p = e^(−${sig(delta)}/${sig(temp)}) ${isP(p)}; u = ${sig(move.u)} ≥ p, so reject and stay at ${sig(from)}.`;
    if (take) {
      current = move.cost;
      accepted++;
      if (uphill) uphillAccepted++;
    }
    best = Math.min(best, current);
    rows.push({ step: i + 1, temp, from, candidate: move.cost, delta, p, u: move.u, accepted: take, uphill, current, best, text });
    temp *= input.alpha;
  });
  const k = rows.length;
  const cooled = input.alpha === 1 ? `the temperature stayed at ${sig(input.temp)}` : `the temperature fell from ${sig(input.temp)} to ${sig(temp)}`;
  const answer = `After ${k} move${k === 1 ? '' : 's'} the cost is ${sig(current)} (lowest held: ${sig(best)}). Accepted ${accepted} of ${k} (${uphillAccepted} uphill), and ${cooled}.`;
  return { input, rows, finalCost: current, best, accepted, uphillAccepted, finalTemp: temp, answer };
}
