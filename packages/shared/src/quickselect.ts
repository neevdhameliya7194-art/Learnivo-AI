/**
 * Quickselect: the k-th smallest value of a list without sorting all of it.
 * Each round partitions the part still in play around a pivot (Lomuto's scheme:
 * the pivot is moved to the end, smaller values are swapped to the front, then
 * the pivot is put between the two groups). The pivot is then in its final sorted
 * position, so only the side holding position k is kept.
 *   comparisons in a round = size of the part − 1
 *   worst case             = (n − 1) + (n − 2) + … + 1 = n(n − 1)/2
 * Deterministic, no AI.
 */
import { ordinal } from './arqsim';

export const QUICKSELECT_LIMITS = { minCount: 2, maxCount: 10, minValue: -99, maxValue: 999 } as const;

export type QuickselectPivot = 'last' | 'first' | 'middle';

export const QUICKSELECT_PIVOT_NAMES: Record<QuickselectPivot, string> = { last: 'last', first: 'first', middle: 'middle' };

export interface QuickselectInput {
  values: number[];
  /** 1 = smallest. */
  k: number;
  pivot: QuickselectPivot;
}

export interface QuickselectRound {
  /** Part in play, 0-based and inclusive. */
  lo: number;
  hi: number;
  pivotValue: number;
  /** Where the pivot was taken from, 0-based. */
  pivotFrom: number;
  /** Where the pivot ends up, 0-based: its final sorted position. */
  pivotAt: number;
  comparisons: number;
  /** Values in the part that are smaller than the pivot. */
  smaller: number;
  /** The whole list after this partition. */
  after: number[];
  decision: 'found' | 'left' | 'right';
}

export interface QuickselectResult {
  input: QuickselectInput;
  rounds: QuickselectRound[];
  /** 0-based position of the answer. */
  target: number;
  value: number;
  comparisons: number;
  worst: number;
  /** True when the search ended because one value was left, not on a pivot. */
  endedOnOne: boolean;
  steps: string[];
  answer: string;
}

/** Whole number with a proper minus sign. */
export function quickselectShow(v: number): string {
  return String(v).replace('-', '−');
}

export function parseQuickselect(listText: string, kText: string, pivot: QuickselectPivot): { values?: QuickselectInput; error?: string } {
  const L = QUICKSELECT_LIMITS;
  const tokens = listText
    .split(/[\s,;]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (tokens.length < L.minCount || tokens.length > L.maxCount) return { error: `Type ${L.minCount} to ${L.maxCount} whole numbers separated by commas or spaces, such as 7 2 9 4.` };
  const values: number[] = [];
  for (const t of tokens) {
    if (!/^[-−]?\d+$/.test(t)) return { error: `"${t}" is not a whole number. Use values such as 7, −3 or 12.` };
    const v = Number(t.replace('−', '-'));
    if (v < L.minValue || v > L.maxValue) return { error: `Keep every value between −99 and ${L.maxValue}.` };
    values.push(v === 0 ? 0 : v);
  }
  const kt = kText.trim();
  if (!/^\d+$/.test(kt) || Number(kt) < 1 || Number(kt) > values.length) return { error: `Type k as a whole number from 1 to ${values.length} (the list has ${values.length} values).` };
  return { values: { values, k: Number(kt), pivot } };
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 's'}`;

export function solveQuickselect(input: QuickselectInput): QuickselectResult {
  const a = [...input.values];
  const n = a.length;
  const target = input.k - 1;
  const rounds: QuickselectRound[] = [];
  const steps: string[] = [];
  const swap = (i: number, j: number) => {
    const t = a[i]!;
    a[i] = a[j]!;
    a[j] = t;
  };
  const nth = input.k === 1 ? 'smallest' : `${ordinal(input.k)} smallest`;
  const span = (from: number, to: number) => (from === to ? `position ${from} alone` : `positions ${from} to ${to}`);
  let lo = 0;
  let hi = n - 1;
  let endedOnOne = false;
  for (;;) {
    if (lo === hi) {
      endedOnOne = true;
      steps.push(`Only position ${lo + 1} is left, so ${quickselectShow(a[lo]!)} is the ${nth}.`);
      break;
    }
    const pivotFrom = input.pivot === 'last' ? hi : input.pivot === 'first' ? lo : Math.floor((lo + hi) / 2);
    swap(pivotFrom, hi);
    const pivotValue = a[hi]!;
    let store = lo;
    let comparisons = 0;
    for (let j = lo; j < hi; j++) {
      comparisons++;
      if (a[j]! < pivotValue) {
        swap(store, j);
        store++;
      }
    }
    swap(store, hi);
    const decision = store === target ? 'found' : target < store ? 'left' : 'right';
    const smaller = store - lo;
    rounds.push({ lo, hi, pivotValue, pivotFrom, pivotAt: store, comparisons, smaller, after: [...a], decision });
    const head = `Partition ${rounds.length}: positions ${lo + 1} to ${hi + 1}, pivot ${quickselectShow(pivotValue)} (the ${QUICKSELECT_PIVOT_NAMES[input.pivot]} one). ${plural(comparisons, 'comparison')} ${comparisons === 1 ? 'finds' : 'find'} ${plural(smaller, 'smaller value')}, so the pivot lands at position ${store + 1}.`;
    if (decision === 'found') {
      steps.push(`${head} That is the position wanted, so ${quickselectShow(pivotValue)} is the ${nth}.`);
      break;
    }
    if (decision === 'left') {
      steps.push(`${head} Position ${input.k} is wanted and ${input.k} < ${store + 1}, so keep the left part, ${span(lo + 1, store)}.`);
      hi = store - 1;
    } else {
      steps.push(`${head} Position ${input.k} is wanted and ${input.k} > ${store + 1}, so keep the right part, ${span(store + 2, hi + 1)}.`);
      lo = store + 1;
    }
  }
  const value = a[target]!;
  const comparisons = rounds.reduce((s, r) => s + r.comparisons, 0);
  const worst = (n * (n - 1)) / 2;
  const answer = `The ${nth} of ${n} values is ${quickselectShow(value)}. Quickselect with the ${QUICKSELECT_PIVOT_NAMES[input.pivot]} value as pivot found it in ${plural(rounds.length, 'partition')} and ${plural(comparisons, 'comparison')}${comparisons === worst ? `, the worst case for ${n} values` : `; the worst case for ${n} values is ${worst}`}.`;
  return { input, rounds, target, value, comparisons, worst, endedOnOne, steps, answer };
}
