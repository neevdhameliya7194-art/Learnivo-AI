/**
 * Semijoin in distributed query processing.
 * R is stored at site 1, S at site 2, and R ⋈ S on the join attribute A is wanted at site 2.
 * Three ways to do it, counted in bytes sent over the network:
 *   1. ship R whole to site 2 and join there: |R|·wR;
 *   2. ship S whole to site 1, join there and ship the result back: |S|·wS + |R ⋈ S|·(wR + wS − wA);
 *   3. semijoin: ship π_A(S) (the distinct join values) to site 1, keep only the R tuples that match
 *      (R ⋉ S) and ship those to site 2 for the final join: d·wA + |R ⋉ S|·wR.
 * Each tuple is reduced to its join value; widths are fixed byte counts. Deterministic, no AI.
 */

export const SEMIJOIN_LIMITS = { maxValues: 40, maxBytes: 10000 } as const;

export interface SemijoinInput {
  /** Join attribute value of every tuple of R, in order. */
  r: string[];
  /** Join attribute value of every tuple of S, in order. */
  s: string[];
  /** Bytes in one tuple of R, one tuple of S, and one join attribute value. */
  wR: number;
  wS: number;
  wA: number;
}

export type SemijoinStrategy = 'shipR' | 'shipS' | 'semijoin';

export interface SemijoinCost {
  strategy: SemijoinStrategy;
  name: string;
  /** Each transfer: what is sent, how many items, the bytes each and the total. */
  transfers: { what: string; count: number; each: number; bytes: number }[];
  total: number;
}

export interface SemijoinResult {
  input: SemijoinInput;
  /** π_A(S): distinct join values of S in first-seen order. */
  projection: string[];
  /** For each tuple of R, whether it survives R ⋉ S. */
  kept: boolean[];
  reducedCount: number;
  joinCount: number;
  joinWidth: number;
  costs: SemijoinCost[];
  best: SemijoinStrategy;
  answer: string;
}

const TOKEN = /^[A-Za-z0-9]+$/;

function splitValues(text: string): string[] {
  return text
    .split(/[\s,]+/)
    .map((t) => t.trim())
    .filter(Boolean);
}

function whole(text: string): number | undefined {
  const t = text.trim();
  if (!/^\d+$/.test(t)) return undefined;
  const v = Number(t);
  return v >= 1 && v <= SEMIJOIN_LIMITS.maxBytes ? v : undefined;
}

export function parseSemijoin(rText: string, sText: string, wRText: string, wSText: string, wAText: string): { values?: SemijoinInput; error?: string } {
  const r = splitValues(rText);
  const s = splitValues(sText);
  if (!r.length) return { error: 'List at least one join value for R.' };
  if (!s.length) return { error: 'List at least one join value for S.' };
  if (r.length > SEMIJOIN_LIMITS.maxValues || s.length > SEMIJOIN_LIMITS.maxValues) return { error: `Use at most ${SEMIJOIN_LIMITS.maxValues} values in each relation.` };
  if (![...r, ...s].every((v) => TOKEN.test(v))) return { error: 'Each join value must be letters or digits, such as 7 or C3.' };
  const wR = whole(wRText);
  const wS = whole(wSText);
  const wA = whole(wAText);
  if (wR === undefined || wS === undefined || wA === undefined) return { error: `Tuple and attribute sizes must be whole numbers of bytes from 1 to ${SEMIJOIN_LIMITS.maxBytes}.` };
  if (wA > wR || wA > wS) return { error: 'The join attribute cannot be wider than a tuple of R or S.' };
  return { values: { r, s, wR, wS, wA } };
}

const NAMES: Record<SemijoinStrategy, string> = {
  shipR: 'Ship R to site 2',
  shipS: 'Ship S to site 1 and the result back',
  semijoin: 'Semijoin R ⋉ S first',
};

export function solveSemijoin(input: SemijoinInput): SemijoinResult {
  const { r, s, wR, wS, wA } = input;
  const projection: string[] = [];
  const countS = new Map<string, number>();
  for (const v of s) {
    if (!countS.has(v)) projection.push(v);
    countS.set(v, (countS.get(v) ?? 0) + 1);
  }
  const kept = r.map((v) => countS.has(v));
  const reducedCount = kept.filter(Boolean).length;
  const joinCount = r.reduce((sum, v) => sum + (countS.get(v) ?? 0), 0);
  const joinWidth = wR + wS - wA;
  const t = (what: string, count: number, each: number) => ({ what, count, each, bytes: count * each });
  const costs: SemijoinCost[] = [
    { strategy: 'semijoin', name: NAMES.semijoin, transfers: [t('π_A(S) to site 1', projection.length, wA), t('R ⋉ S to site 2', reducedCount, wR)], total: 0 },
    { strategy: 'shipR', name: NAMES.shipR, transfers: [t('R to site 2', r.length, wR)], total: 0 },
    { strategy: 'shipS', name: NAMES.shipS, transfers: [t('S to site 1', s.length, wS), t('R ⋈ S to site 2', joinCount, joinWidth)], total: 0 },
  ];
  for (const c of costs) c.total = c.transfers.reduce((sum, x) => sum + x.bytes, 0);
  // Ties go to the earlier strategy in the list: semijoin, then shipping R, then shipping S.
  const best = costs.reduce((a, b) => (b.total < a.total ? b : a)).strategy;
  const semi = costs[0]!;
  const shipR = costs[1]!;
  const shipS = costs[2]!;
  const others = costs.filter((c) => c.strategy !== best);
  const runnerUp = others.reduce((a, b) => (b.total < a.total ? b : a));
  const bestCost = costs.find((c) => c.strategy === best)!;
  const head = `The semijoin sends ${semi.total} bytes (${semi.transfers[0]!.bytes} for π_A(S) + ${semi.transfers[1]!.bytes} for the ${reducedCount} of ${r.length} R tuples that match), against ${shipR.total} to ship R and ${shipS.total} to ship S and the ${joinCount}-tuple result.`;
  const tail =
    bestCost.total === runnerUp.total
      ? ` ${NAMES[best]} is cheapest, tied with ${runnerUp.name.charAt(0).toLowerCase()}${runnerUp.name.slice(1)}.`
      : ` Cheapest: ${NAMES[best].charAt(0).toLowerCase()}${NAMES[best].slice(1)}, saving ${runnerUp.total - bestCost.total} bytes on the next best.`;
  return { input, projection, kept, reducedCount, joinCount, joinWidth, costs, best, answer: head + tail };
}
