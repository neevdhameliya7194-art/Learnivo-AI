/**
 * Longest increasing subsequence by patience sorting, O(n log n).
 * Each number goes on the leftmost pile whose top is ≥ x (strictly increasing) or > x (equal numbers
 * allowed); if there is none it starts a new pile. It remembers the top of the pile on its left at that
 * moment. The number of piles is the length, and following the links back from the last pile gives one
 * subsequence. The simple O(n²) table len[i] is kept for comparison. Deterministic, no AI.
 */

export const LIS_LIMITS = { min: 2, max: 16 } as const;

export interface LisInput {
  xs: number[];
  /** Equal neighbours allowed: longest non-decreasing subsequence. */
  equal: boolean;
}

export interface LisStep {
  /** Position of the number placed in this step; −1 in the last step, which reads the answer. */
  i: number;
  pile: number;
  isNew: boolean;
  /** Pile tops compared by binary search. */
  looks: number;
  piles: number[][];
  /** Positions of the answer; empty before the last step. */
  picked: number[];
  note: string;
}

export interface LisResult {
  input: LisInput;
  steps: LisStep[];
  /** For each position the position before it in the chain, or −1. */
  back: number[];
  /** Length of the longest subsequence that ends at each position. */
  len: number[];
  picked: number[];
  /** Pile tops compared in all, against n(n − 1)/2 pairs of the simple table. */
  looks: number;
  pairs: number;
  answer: string;
}

export const showLis = (v: number): string => String(v).replace('-', '−');

/** The simple table: len[i] = 1 + the largest len[j] with j < i and x[j] < x[i]. */
export function lisTable(xs: number[], equal: boolean): number[] {
  const len: number[] = [];
  xs.forEach((x, i) => {
    let best = 0;
    for (let j = 0; j < i; j++) if (xs[j]! < x || (equal && xs[j] === x)) best = Math.max(best, len[j]!);
    len.push(best + 1);
  });
  return len;
}

export function solveLis(input: LisInput): LisResult {
  const { xs, equal } = input;
  let piles: number[][] = [];
  const back: number[] = [];
  const steps: LisStep[] = [];
  xs.forEach((x, i) => {
    let lo = 0;
    let hi = piles.length;
    let looks = 0;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      const top = xs[piles[mid]!.at(-1)!]!;
      looks++;
      if (equal ? top > x : top >= x) hi = mid;
      else lo = mid + 1;
    }
    const isNew = lo === piles.length;
    const left = lo > 0 ? piles[lo - 1]!.at(-1)! : -1;
    back.push(left);
    const old = isNew ? null : xs[piles[lo]!.at(-1)!]!;
    piles = isNew ? [...piles, [i]] : piles.map((p, k) => (k === lo ? [...p, i] : p));
    const rule = equal ? 'greater than' : 'at least';
    const link = left >= 0 ? ` It remembers ${showLis(xs[left]!)}, the top of pile ${lo}.` : '';
    const note =
      i === 0
        ? `${showLis(x)} starts pile 1.`
        : isNew
          ? `No top is ${rule} ${showLis(x)}, so it starts pile ${lo + 1}.${link}`
          : `${showLis(x)} goes on pile ${lo + 1}, the first one with ${equal ? 'a larger top' : 'a top at least as large'} (${showLis(old!)}).${link}`;
    steps.push({ i, pile: lo, isNew, looks, piles, picked: [], note });
  });
  const picked: number[] = [];
  for (let k = piles.at(-1)!.at(-1)!; k >= 0; k = back[k]!) picked.unshift(k);
  const seq = picked.map((k) => showLis(xs[k]!)).join(', ');
  steps.push({ i: -1, pile: -1, isNew: false, looks: 0, piles, picked, note: `Start at the top of the last pile and follow the links back: ${picked.map((k) => showLis(xs[k]!)).reverse().join(' ← ')}. That is one longest subsequence; there can be others.` });
  const n = xs.length;
  const answer = `The longest ${equal ? 'non-decreasing' : 'increasing'} subsequence has ${picked.length} number${picked.length === 1 ? '' : 's'}, for example ${seq}.`;
  return { input, steps, back, len: lisTable(xs, equal), picked, looks: steps.reduce((s, t) => s + t.looks, 0), pairs: (n * (n - 1)) / 2, answer };
}

export function parseLis(t: { xs: string; equal: boolean }): { values?: LisInput; error?: string } {
  const parts = t.xs.replaceAll('−', '-').split(/[\s,;]+/).filter(Boolean);
  if (parts.length < LIS_LIMITS.min) return { error: 'Type at least two numbers.' };
  if (parts.length > LIS_LIMITS.max) return { error: `Use at most ${LIS_LIMITS.max} numbers.` };
  const bad = parts.find((p) => !/^-?\d{1,3}$/.test(p));
  if (bad !== undefined) return { error: `“${bad.replace('-', '−')}” is not a whole number from −999 to 999.` };
  return { values: { xs: parts.map((p) => Number(p) + 0), equal: t.equal } };
}
