/**
 * The secretary problem (optimal stopping): n candidates come in random order; after each interview
 * you say yes or no for good. Rule: let the first r go by, then take the first one better than all
 * seen so far (the last one if none is). Chance of getting the very best:
 *   P(r) = (r/n) · Σ_{k=r+1}^{n} 1/(k − 1),  P(0) = 1/n.
 * The best r is about n/e and the chance about 1/e ≈ 0.368. Also one seeded random order played out,
 * and the share of wins in many seeded orders. Deterministic, no AI.
 */
import { aptitudeRng } from './aptitude';

export const SECRETARY_LIMITS = { minN: 2, maxN: 200, maxTry: 9999, runs: 2000 } as const;

export interface SecretaryInput {
  n: number;
  r: number;
  /** Which random order to play (seed). */
  attempt: number;
}

export interface SecretaryPlay {
  /** Rank of each candidate in the order they come (1 = the best of all). */
  ranks: number[];
  /** Position taken (from 0). */
  pick: number;
  /** Nobody after the first r beat them, so the last one was forced. */
  forced: boolean;
}

export interface SecretaryResult {
  input: SecretaryInput;
  p: number;
  /** P(r) for r = 0 … n − 1. */
  curve: number[];
  bestR: number;
  bestP: number;
  play: SecretaryPlay;
  /** Share of wins over seeded random orders. */
  simulated: number;
  answer: string;
  story: string;
}

export function secretaryShow(v: number): string {
  return String(Number(v.toPrecision(4)));
}

export function secretaryChance(n: number, r: number): number {
  if (r === 0) return 1 / n;
  let s = 0;
  for (let k = r + 1; k <= n; k++) s += 1 / (k - 1);
  return (r / n) * s;
}

export function parseSecretary(nText: string, rText: string, tryText: string): { values?: SecretaryInput; error?: string } {
  const L = SECRETARY_LIMITS;
  const whole = (t: string) => (/^\d{1,6}$/.test(t.trim()) ? Number(t.trim()) : NaN);
  const n = whole(nText);
  if (!(n >= L.minN && n <= L.maxN)) return { error: `The number of candidates must be a whole number from ${L.minN} to ${L.maxN}.` };
  const r = whole(rText);
  if (!(r <= n - 1)) return { error: `The number you let go by must be a whole number from 0 to ${n - 1}.` };
  const attempt = whole(tryText);
  if (!(attempt >= 1 && attempt <= L.maxTry)) return { error: `The order number must be a whole number from 1 to ${L.maxTry}.` };
  return { values: { n, r, attempt } };
}

/** Plays the rule on one order of ranks (1 = best). */
export function secretaryPlay(ranks: number[], r: number): SecretaryPlay {
  let best = Infinity;
  for (let i = 0; i < ranks.length; i++) {
    if (i >= r && ranks[i]! < best) return { ranks, pick: i, forced: false };
    best = Math.min(best, ranks[i]!);
  }
  return { ranks, pick: ranks.length - 1, forced: true };
}

function shuffled(n: number, rnd: () => number): number[] {
  const a = Array.from({ length: n }, (_, i) => i + 1);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

export function solveSecretary(input: SecretaryInput): SecretaryResult {
  const { n, r, attempt } = input;
  const s = secretaryShow;
  const curve = Array.from({ length: n }, (_, k) => secretaryChance(n, k));
  let bestR = 0;
  curve.forEach((v, k) => {
    if (v > curve[bestR]! + 1e-12) bestR = k;
  });
  const play = secretaryPlay(shuffled(n, aptitudeRng(attempt)), r);
  const rnd = aptitudeRng(20261);
  let wins = 0;
  for (let t = 0; t < SECRETARY_LIMITS.runs; t++) {
    const one = secretaryPlay(shuffled(n, rnd), r);
    if (one.ranks[one.pick] === 1) wins++;
  }
  const got = play.ranks[play.pick]!;
  const who = `candidate ${play.pick + 1}`;
  const story = `${r === 0 ? 'Nobody is let go by' : r === 1 ? `The first one goes by, ranked ${play.ranks[0]!}` : `The first ${r} go by; the best of them ranks ${Math.min(...play.ranks.slice(0, r))}`}. ${
    play.forced ? `Nobody later is better, so the last one, ${who}, must be taken` : `Take ${who}, ${play.pick === 0 ? 'the very first' : 'the first one better than all before'}`
  }: rank ${got} of ${n}${got === 1 ? ', the best. A win!' : '.'}`;
  const answer = `Letting ${r} of ${n} go by gets the very best one with chance ${s(curve[r]!)}. ${r === bestR ? 'That is the best rule.' : `The best rule lets ${bestR} go by, with chance ${s(curve[bestR]!)}.`}`;
  return { input, p: curve[r]!, curve, bestR, bestP: curve[bestR]!, play, simulated: wins / SECRETARY_LIMITS.runs, answer, story };
}
