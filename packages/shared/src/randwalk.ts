/**
 * The simple random walk on a line: start at 0 and take n steps, each one +1 with probability p
 * or −1 with probability q = 1 − p, independently. To end at position k the walk needs
 * r = (n + k)/2 steps right, so
 *   P(Sₙ = k) = C(n, r) · p^r · q^(n − r)   when n + k is even and |k| ≤ n, and 0 otherwise;
 *   E[Sₙ] = n(p − q),   Var[Sₙ] = 4npq.
 * The spread grows like √n, not n. Deterministic, no AI: every number is exact probability, and
 * nothing is simulated.
 */

export const RANDWALK_LIMITS = { maxSteps: 50 } as const;

export interface RandWalkInput {
  steps: number;
  p: number;
  target: number;
}

export interface RandWalkPoint {
  k: number;
  /** Steps right needed to end here. */
  rights: number;
  /** Number of different orders of the steps, C(n, rights). */
  ways: number;
  prob: number;
}

export interface RandWalkResult {
  input: RandWalkInput;
  q: number;
  /** Every position the walk can end on, from −n to n in twos. */
  points: RandWalkPoint[];
  /** False when the target has the wrong parity or is too far away. */
  reachable: boolean;
  /** Steps right needed for the target, or null when it cannot be reached. */
  rights: number | null;
  ways: number;
  prob: number;
  /** P(Sₙ ≥ target). */
  atLeast: number;
  /** P(Sₙ = 0): back at the start. */
  back: number;
  mean: number;
  variance: number;
  sd: number;
  /** E|Sₙ|, the expected distance from the start. */
  distance: number;
  /** The most likely final position (the smaller one if two tie). */
  mode: number;
  /** Every final position that shares the highest probability (one or two). */
  modes: number[];
  working: string;
  answer: string;
}

export const RANDWALK_EXAMPLES = [
  { label: 'Fair, 10 steps', steps: '10', p: '0.5', target: '2' },
  { label: 'Back at the start', steps: '20', p: '0.5', target: '0' },
  { label: 'Biased right', steps: '30', p: '0.6', target: '6' },
  { label: 'Wrong parity', steps: '9', p: '0.5', target: '2' },
] as const;

export function fmtRandWalk(v: number): string {
  if (v === 0) return '0';
  // Very small chances keep four figures: 9.537 × 10^−7, never 0.
  if (Math.abs(v) < 1e-4) {
    const [m, e] = v.toExponential(3).split('e');
    return `${String(Number(m)).replace('-', '−')} × 10^${String(Number(e)).replace('-', '−')}`;
  }
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** A position with its sign: +2, 0, −3. */
export function randWalkPos(k: number): string {
  return k > 0 ? `+${k}` : k < 0 ? `−${-k}` : '0';
}

function randWalkProb(text: string): number | undefined {
  const t = text.trim();
  const frac = /^(\d+(?:\.\d+)?)\s*\/\s*(\d+(?:\.\d+)?)$/.exec(t);
  if (frac) {
    const d = Number(frac[2]);
    return d > 0 ? Number(frac[1]) / d : undefined;
  }
  if (!/^\d*\.?\d+$/.test(t)) return undefined;
  return Number(t);
}

/** C(n, r) in exact whole-number arithmetic (n ≤ 50 keeps every product below 2^53). */
export function randWalkChoose(n: number, r: number): number {
  if (r < 0 || r > n) return 0;
  const m = Math.min(r, n - r);
  let c = 1;
  for (let i = 0; i < m; i++) c = (c * (n - i)) / (i + 1);
  return c;
}

export function parseRandWalk(stepsText: string, pText: string, targetText: string): { values?: RandWalkInput; error?: string } {
  const max = RANDWALK_LIMITS.maxSteps;
  const steps = Number(stepsText.trim());
  if (!/^\d+$/.test(stepsText.trim()) || steps < 1 || steps > max) return { error: `The number of steps is a whole number from 1 to ${max}.` };
  const p = randWalkProb(pText);
  if (p === undefined || !(p > 0 && p < 1)) return { error: 'The chance of a step right is between 0 and 1, such as 0.5 or 1/3 (not 0 or 1 itself).' };
  const t = targetText.trim().replace(/−/g, '-');
  const target = Number(t);
  if (!/^[-+]?\d+$/.test(t) || Math.abs(target) > max) return { error: `The position to ask about is a whole number from −${max} to ${max}.` };
  return { values: { steps, p, target: target + 0 } };
}

export function solveRandWalk(input: RandWalkInput): RandWalkResult {
  const { steps: n, p, target: k } = input;
  const q = 1 - p;
  const points: RandWalkPoint[] = [];
  for (let r = 0; r <= n; r++) {
    const ways = randWalkChoose(n, r);
    points.push({ k: 2 * r - n, rights: r, ways, prob: ways * p ** r * q ** (n - r) });
  }
  const far = Math.abs(k) > n;
  const reachable = !far && (n + k) % 2 === 0;
  const hit = reachable ? points[(n + k) / 2]! : null;
  const prob = hit ? hit.prob : 0;
  const atLeast = points.filter((x) => x.k >= k).reduce((s, x) => s + x.prob, 0);
  const back = n % 2 === 0 ? points[n / 2]!.prob : 0;
  const mean = n * (p - q);
  const variance = 4 * n * p * q;
  const sd = Math.sqrt(variance);
  const distance = points.reduce((s, x) => s + Math.abs(x.k) * x.prob, 0);
  let mode = points[0]!;
  for (const x of points) if (x.prob > mode.prob * (1 + 1e-12)) mode = x;
  const modes = points.filter((x) => x.prob >= mode.prob * (1 - 1e-12)).map((x) => x.k);
  const s = (v: number, w: string) => `${v} ${w}${v === 1 ? '' : 's'}`;
  const f = fmtRandWalk;
  const working = hit
    ? `P(S = ${randWalkPos(k)}) = C(${n}, ${hit.rights}) × ${f(p)}^${hit.rights} × ${f(q)}^${n - hit.rights} = ${hit.ways} × ${f(p ** hit.rights * q ** (n - hit.rights))} = ${f(prob)}`
    : far
      ? `|${randWalkPos(k)}| is more than ${n}, so P(S = ${randWalkPos(k)}) = 0`
      : `(${n} + ${k < 0 ? `(${randWalkPos(k)})` : k})/2 is not a whole number, so P(S = ${randWalkPos(k)}) = 0`;
  const first = hit
    ? `After ${s(n, 'step')} the walker is at ${randWalkPos(k)} with probability ${f(prob)}: it needs ${s(hit.rights, 'step')} right and ${n - hit.rights} left, ${hit.ways === 1 ? 'which can happen in only one order' : `in any of ${hit.ways} orders`}.`
    : far
      ? `After ${s(n, 'step')} the walker cannot be at ${randWalkPos(k)}: that is more than ${s(n, 'step')} from the start.`
      : `After ${s(n, 'step')} the walker cannot be at ${randWalkPos(k)}: ${n % 2 === 0 ? 'an even' : 'an odd'} number of steps always ends on an ${n % 2 === 0 ? 'even' : 'odd'} position.`;
  const answer = `${first} On average it ends at ${f(Math.abs(mean) < 1e-12 ? 0 : mean)}, give or take ${f(sd)} (the standard deviation), and its expected distance from the start is ${f(distance)}.`;
  return { input, q, points, reachable, rights: hit ? hit.rights : null, ways: hit ? hit.ways : 0, prob, atLeast, back, mean, variance, sd, distance, mode: mode.k, modes, working, answer };
}
