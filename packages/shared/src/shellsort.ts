/**
 * Shell sort: insertion sort on elements a gap apart, with the gap shrinking to 1. Early passes
 * move values a long way in few steps, so the last pass (plain insertion sort) has little left to
 * do. Every pass records its groups, comparisons, shifts and the inversions still left.
 * Deterministic, no AI.
 */

export const SHELLSORT_LIMITS = { minItems: 2, maxItems: 16, maxGaps: 6 } as const;

export type ShellGaps = 'shell' | 'knuth' | 'hibbard' | 'custom';

export const SHELL_GAP_NAMES: Record<ShellGaps, string> = { shell: 'Shell: n/2, n/4 …', knuth: 'Knuth: 1, 4, 13 …', hibbard: 'Hibbard: 1, 3, 7 …', custom: 'My own' };

export interface ShellSortInput {
  items: number[];
  gaps: number[];
}

export interface ShellPass {
  gap: number;
  before: number[];
  after: number[];
  comparisons: number;
  shifts: number;
  /** Pairs still in the wrong order after the pass. */
  inversions: number;
  /** What each insertion did, for values that moved. */
  notes: string[];
}

export interface ShellSortResult {
  input: ShellSortInput;
  passes: ShellPass[];
  sorted: number[];
  comparisons: number;
  shifts: number;
  /** The same list by plain insertion sort. */
  plain: { comparisons: number; shifts: number };
  startInversions: number;
  answer: string;
}

export const SHELLSORT_EXAMPLES = [
  { label: 'Eight values', items: '35 33 42 10 14 19 27 44', kind: 'shell', gaps: '' },
  { label: 'Reversed', items: '16 15 14 13 12 11 10 9 8 7 6 5 4 3 2 1', kind: 'knuth', gaps: '' },
  { label: 'Already sorted', items: '1 2 3 4 5 6 7 8', kind: 'shell', gaps: '' },
  { label: 'Unlucky gaps', items: '1 9 2 10 3 11 4 12 5 13 6 14 7 15 8 16', kind: 'custom', gaps: '8 4 2 1' },
] as const;

/** The gaps of a named sequence that are smaller than n, largest first. */
export function shellGaps(kind: Exclude<ShellGaps, 'custom'>, n: number): number[] {
  const out: number[] = [];
  if (kind === 'shell') for (let g = Math.floor(n / 2); g >= 1; g = Math.floor(g / 2)) out.push(g);
  else for (let g = 1; g < n; g = kind === 'knuth' ? 3 * g + 1 : 2 * g + 1) out.unshift(g);
  return out;
}

export function parseShellSort(itemText: string, kind: ShellGaps, gapText: string): { values?: ShellSortInput; error?: string } {
  const L = SHELLSORT_LIMITS;
  const words = itemText.replace(/[−–]/g, '-').split(/[\s,]+/).filter(Boolean);
  const bad = words.find((w) => !/^-?\d{1,4}$/.test(w));
  if (bad) return { error: `"${bad}" is not a whole number of up to 4 digits.` };
  if (words.length < L.minItems || words.length > L.maxItems) return { error: `Type ${L.minItems} to ${L.maxItems} numbers, such as 35 33 42 10.` };
  const items = words.map((w) => Number(w) || 0);
  if (kind !== 'custom') return { values: { items, gaps: shellGaps(kind, items.length) } };
  const gs = gapText.split(/[\s,]+/).filter(Boolean);
  if (!gs.length || gs.length > L.maxGaps) return { error: `Type 1 to ${L.maxGaps} gaps, such as 4 2 1.` };
  const gaps = gs.map((g) => (/^\d+$/.test(g) ? Number(g) : NaN));
  if (gaps.some((g) => !(g >= 1) || g >= items.length)) return { error: `Every gap is a whole number from 1 to ${items.length - 1}, less than the number of values.` };
  if (gaps.some((g, i) => i > 0 && g >= gaps[i - 1]!)) return { error: 'Each gap must be smaller than the one before.' };
  if (gaps.at(-1) !== 1) return { error: 'The last gap must be 1; without that pass the list may not end up sorted.' };
  return { values: { items, gaps } };
}

function shellInversions(a: readonly number[]): number {
  let n = 0;
  for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (a[i]! > a[j]!) n++;
  return n;
}

const shown = (v: number) => String(v).replace('-', '−');

function shellPass(before: readonly number[], gap: number): ShellPass {
  const a = before.slice();
  let comparisons = 0;
  let shifts = 0;
  const notes: string[] = [];
  for (let i = gap; i < a.length; i++) {
    const v = a[i]!;
    let j = i;
    while (j >= gap) {
      comparisons++;
      if (a[j - gap]! <= v) break;
      a[j] = a[j - gap]!;
      shifts++;
      j -= gap;
    }
    a[j] = v;
    if (j !== i) notes.push(`${shown(v)} moves from place ${i + 1} to place ${j + 1}`);
  }
  return { gap, before: before.slice(), after: a, comparisons, shifts, inversions: shellInversions(a), notes };
}

export function solveShellSort(input: ShellSortInput): ShellSortResult {
  const passes: ShellPass[] = [];
  let a = input.items;
  for (const g of input.gaps) {
    const p = shellPass(a, g);
    passes.push(p);
    a = p.after;
  }
  const comparisons = passes.reduce((s, p) => s + p.comparisons, 0);
  const shifts = passes.reduce((s, p) => s + p.shifts, 0);
  const one = shellPass(input.items, 1);
  const plain = { comparisons: one.comparisons, shifts: one.shifts };
  const count = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  const diff = plain.comparisons - comparisons;
  const verdict = diff > 0 ? count(diff, 'fewer comparison') : diff < 0 ? count(-diff, 'more comparison') : 'the same number of comparisons';
  const answer = `Sorted: ${a.map(shown).join(' ')}. ${input.gaps.length === 1 ? 'Gap 1 alone takes' : `Gaps ${input.gaps.join(', ')} take`} ${count(comparisons, 'comparison')} and ${count(shifts, 'shift')}. Plain insertion sort takes ${plain.comparisons} and ${plain.shifts}, so Shell sort needs ${verdict} here.`;
  return { input, passes, sorted: a, comparisons, shifts, plain, startInversions: shellInversions(input.items), answer };
}
