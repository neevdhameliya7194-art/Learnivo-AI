/**
 * Dynamic time warping: the cheapest way to line up two series when one runs faster in places.
 * D(i, j) = |a_i − b_j| + min(D(i−1, j−1), D(i−1, j), D(i, j−1)). Deterministic, no AI.
 */

export const DTW_LIMITS = { min: 2, max: 10 } as const;

export interface DtwInput {
  a: number[];
  b: number[];
  /** Largest |i − j| allowed, or null for no limit. */
  window: number | null;
}

export interface DtwResult {
  input: DtwInput;
  /** null: outside the window. */
  table: (number | null)[][];
  /** Matched pairs (from 0), first to last. */
  path: { i: number; j: number; cost: number }[];
  distance: number;
  /** Point-by-point sum of differences, only for equal lengths. */
  direct: number | null;
  answer: string;
}

export const DTW_EXAMPLES: { label: string; a: string; b: string; window: string }[] = [
  { label: 'Same shape, later', a: '1 1 2 5 2 1 1', b: '1 1 1 2 5 2 1', window: '' },
  { label: 'Slow and fast', a: '1 3 4 9 8 2', b: '1 1 3 3 4 9 9 8 2', window: '' },
  { label: 'Tight window', a: '1 5 1 1 1 1', b: '1 1 1 1 5 1', window: '1' },
];

export function fmtDtw(v: number): string {
  const s = String(Number(v.toPrecision(4)));
  return s.replace('-', '−');
}

export function parseDtw(t: { a: string; b: string; window: string }): { values?: DtwInput; error?: string } {
  const lists: number[][] = [];
  for (const [name, text] of [['first', t.a], ['second', t.b]] as const) {
    const words = text.replace(/−/g, '-').split(/[\s,]+/).filter(Boolean);
    const bad = words.find((w) => !/^-?(\d+\.?\d*|\.\d+)$/.test(w) || Math.abs(Number(w)) > 1000);
    if (bad) return { error: `“${bad}” in the ${name} series is not a number from −1000 to 1000.` };
    if (words.length < DTW_LIMITS.min || words.length > DTW_LIMITS.max) return { error: `The ${name} series needs ${DTW_LIMITS.min} to ${DTW_LIMITS.max} numbers.` };
    lists.push(words.map(Number));
  }
  const [a, b] = lists as [number[], number[]];
  const w = t.window.trim();
  if (w && !/^\d$/.test(w)) return { error: 'The window is a whole number from 0 to 9. Leave it empty for no limit.' };
  const gap = Math.abs(a.length - b.length);
  if (w && Number(w) < gap) return { error: `The lengths differ by ${gap}, so the window must be at least ${gap}.` };
  return { values: { a, b, window: w ? Number(w) : null } };
}

export function solveDtw(input: DtwInput): DtwResult {
  const { a, b, window } = input;
  const D: number[][] = a.map(() => b.map(() => Infinity));
  const at = (i: number, j: number) => (i < 0 || j < 0 ? Infinity : D[i]![j]!);
  for (let i = 0; i < a.length; i++) {
    for (let j = 0; j < b.length; j++) {
      if (window !== null && Math.abs(i - j) > window) continue;
      const before = i === 0 && j === 0 ? 0 : Math.min(at(i - 1, j - 1), at(i - 1, j), at(i, j - 1));
      D[i]![j] = Math.abs(a[i]! - b[j]!) + before;
    }
  }
  const path: DtwResult['path'] = [];
  let [i, j] = [a.length - 1, b.length - 1];
  for (;;) {
    path.unshift({ i, j, cost: Math.abs(a[i]! - b[j]!) });
    if (i === 0 && j === 0) break;
    // On a tie the diagonal step comes first, then the step back in the first series.
    const options = [[i - 1, j - 1], [i - 1, j], [i, j - 1]] as const;
    let best = options[0];
    for (const o of options) if (at(o[0], o[1]) < at(best[0], best[1])) best = o;
    [i, j] = best;
  }
  const distance = D[a.length - 1]![b.length - 1]!;
  const direct = a.length === b.length ? a.reduce((s, v, n) => s + Math.abs(v - b[n]!), 0) : null;
  const tail = direct === null ? 'The lengths differ, so point by point cannot be used.' : `Point by point they differ by ${fmtDtw(direct)}.`;
  return { input, table: D.map((row) => row.map((v) => (Number.isFinite(v) ? v : null))), path, distance, direct, answer: `DTW distance = ${fmtDtw(distance)}. ${tail}` };
}
