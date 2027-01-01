/**
 * The pigeonhole principle. Put n items into k boxes:
 *   - some box holds at least ⌈n/k⌉ items, and the even spread shows no more can be promised;
 *   - to be sure some box holds r items you need k(r − 1) + 1 items, because k(r − 1) items
 *     can sit r − 1 to a box.
 * Deterministic, no AI.
 */

export const PIGEONHOLE_LIMITS = { maxItems: 100000, maxBoxes: 10000, maxWanted: 100000, maxDrawn: 20 } as const;

export interface PigeonholeInput {
  /** Items (pigeons). */
  n: number;
  /** Boxes (pigeonholes). */
  k: number;
  /** How many we want to be sure of in one box. */
  r: number;
}

export interface PigeonholeResult {
  input: PigeonholeInput;
  /** ⌈n/k⌉: some box must hold at least this many. */
  guaranteed: number;
  /** ⌊n/k⌋. */
  low: number;
  /** Boxes holding ⌈n/k⌉ in the even spread (all k when k divides n). */
  highBoxes: number;
  /** k(r − 1) + 1: items needed to be sure one box holds r. */
  needed: number;
  /** n ≥ needed. */
  enough: boolean;
  /** The even spread, box by box (only the first maxDrawn boxes). */
  spread: number[];
  proof: string;
  tight: string;
  verdict: string;
  answer: string;
}

const fmt = (v: number) => v.toLocaleString('en-US');

function wholeIn(text: string, lo: number, hi: number): number | undefined {
  const t = text.trim().replace(/,/g, '');
  if (!/^\d+$/.test(t)) return undefined;
  const v = Number(t);
  return v >= lo && v <= hi ? v : undefined;
}

export function parsePigeonhole(nText: string, kText: string, rText: string): { values?: PigeonholeInput; error?: string } {
  const L = PIGEONHOLE_LIMITS;
  const n = wholeIn(nText, 1, L.maxItems);
  if (n === undefined) return { error: `The number of items is a whole number from 1 to ${fmt(L.maxItems)}.` };
  const k = wholeIn(kText, 1, L.maxBoxes);
  if (k === undefined) return { error: `The number of boxes is a whole number from 1 to ${fmt(L.maxBoxes)}.` };
  const r = wholeIn(rText, 1, L.maxWanted);
  if (r === undefined) return { error: `The number wanted in one box is a whole number from 1 to ${fmt(L.maxWanted)}.` };
  return { values: { n, k, r } };
}

export function solvePigeonhole(input: PigeonholeInput): PigeonholeResult {
  const { n, k, r } = input;
  const guaranteed = Math.ceil(n / k);
  const low = Math.floor(n / k);
  const rem = n % k;
  const highBoxes = rem === 0 ? k : rem;
  const needed = k * (r - 1) + 1;
  const enough = n >= needed;
  const spread = Array.from({ length: Math.min(k, PIGEONHOLE_LIMITS.maxDrawn) }, (_, i) => (rem === 0 || i < rem ? guaranteed : low));
  const g1 = guaranteed - 1;
  const boxWord = (c: number) => (c === 1 ? 'box' : 'boxes');
  const proof = `If every box held at most ${fmt(g1)}, the ${fmt(k)} ${boxWord(k)} would hold at most ${fmt(k)} × ${fmt(g1)} = ${fmt(k * g1)} items, fewer than ${fmt(n)}. So some box holds ${fmt(guaranteed)} or more.`;
  const tight =
    rem === 0
      ? `Putting ${fmt(guaranteed)} in each of the ${fmt(k)} ${boxWord(k)} shows that no box has to hold more than ${fmt(guaranteed)}.`
      : `The even spread puts ${fmt(guaranteed)} in ${fmt(highBoxes)} ${boxWord(highBoxes)} and ${fmt(low)} in the other ${fmt(k - highBoxes)}, so no box has to hold more than ${fmt(guaranteed)}.`;
  const verdict = enough
    ? `${fmt(n)} ≥ ${fmt(needed)}, so ${fmt(n)} items are enough: some box holds at least ${fmt(guaranteed)} ≥ ${fmt(r)}.`
    : `${fmt(n)} < ${fmt(needed)}, so ${fmt(n)} items are not enough: they can be spread with at most ${fmt(guaranteed)} in a box, and ${fmt(guaranteed)} < ${fmt(r)}.`;
  const answer = `Putting ${fmt(n)} items into ${fmt(k)} ${boxWord(k)}, some box must hold at least ⌈${fmt(n)}/${fmt(k)}⌉ = ${fmt(guaranteed)}. To be sure one box holds ${fmt(r)}, you need ${fmt(k)} × (${fmt(r)} − 1) + 1 = ${fmt(needed)} items, so ${fmt(n)} ${enough ? 'is enough' : 'is not enough'}.`;
  return { input, guaranteed, low, highBoxes, needed, enough, spread, proof, tight, verdict, answer };
}
