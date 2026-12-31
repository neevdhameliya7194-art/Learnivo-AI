/**
 * Median filter with an odd window of N samples, N = 2r + 1:
 *   y[n] = the middle one of x[n − r] … x[n + r] after sorting.
 * Past the ends the first or last sample is repeated. The moving average of the same window is
 * worked out beside it. A burst of up to r wrong samples on a flat signal is removed completely;
 * a rising or falling signal, and so a sharp edge, passes unchanged. Deterministic, no AI.
 */

export const MEDIANFILT_LIMITS = { samples: 24, least: 5, size: 999 } as const;
export const MEDIANFILT_WINDOWS = [3, 5, 7] as const;

export interface MedianFiltInput {
  x: number[];
  window: number;
}

export interface MedianFiltStep {
  n: number;
  window: number[];
  sorted: number[];
  median: number;
  mean: number;
  note: string;
}

export interface MedianFiltResult {
  input: MedianFiltInput;
  steps: MedianFiltStep[];
  /** Samples that each filter changes. */
  medianChanged: number;
  meanChanged: number;
  /** The sample that the median moves most, or −1 when it changes nothing. */
  worst: number;
  /** The longest burst that is always removed from a flat signal. */
  burst: number;
  answer: string;
}

export interface MedianFiltFields {
  x: string;
  window: number;
}

export const MEDIANFILT_EXAMPLES: { label: string; fields: MedianFiltFields }[] = [
  { label: 'One spike', fields: { x: '10 11 12 11 60 12 13 12 11 12 10 11', window: 3 } },
  { label: 'Sharp edge', fields: { x: '10 10 10 10 10 40 40 40 40 40', window: 5 } },
  { label: 'Burst of two', fields: { x: '20 20 20 20 70 75 20 20 20 20 20', window: 3 } },
  { label: 'Fast wave', fields: { x: '0 30 0 30 0 30 0 30 0 30', window: 3 } },
];

/** Up to two decimals, with a real minus sign. */
export function fmtMedianFilt(v: number): string {
  return String(Math.round(v * 100) / 100).replace('-', '−');
}

export function parseMedianFilt(f: MedianFiltFields): { values?: MedianFiltInput; error?: string } {
  const words = f.x.split(/[\s,;]+/).filter(Boolean);
  const { samples, least, size } = MEDIANFILT_LIMITS;
  if (words.length < least || words.length > samples) return { error: `Type ${least} to ${samples} samples with spaces between, such as 10 11 60 12 11.` };
  const x: number[] = [];
  for (const w of words) {
    const v = Number(w.replace('−', '-'));
    if (!Number.isFinite(v) || Math.abs(v) > size) return { error: `"${w}" is not a sample. Use numbers from −${size} to ${size}.` };
    x.push(v);
  }
  if (!(MEDIANFILT_WINDOWS as readonly number[]).includes(f.window)) return { error: 'The window is 3, 5 or 7 samples.' };
  if (f.window > x.length) return { error: `A window of ${f.window} needs at least ${f.window} samples.` };
  return { values: { x, window: f.window } };
}

export function solveMedianFilt(input: MedianFiltInput): MedianFiltResult {
  const { x, window: size } = input;
  const r = (size - 1) / 2;
  const list = (v: number[]) => v.map(fmtMedianFilt).join(', ');
  const steps = x.map((_, n): MedianFiltStep => {
    const window = Array.from({ length: size }, (_, k) => x[Math.min(x.length - 1, Math.max(0, n - r + k))]!);
    const sorted = window.slice().sort((a, b) => a - b);
    const median = sorted[r]!;
    const mean = window.reduce((a, b) => a + b, 0) / size;
    return { n, window, sorted, median, mean, note: `Sample ${n}: the window holds ${list(window)}. Sorted: ${list(sorted)}. The middle one is ${fmtMedianFilt(median)}; the average is ${fmtMedianFilt(mean)}.` };
  });
  const medianChanged = steps.filter((s) => s.median !== x[s.n]).length;
  const meanChanged = steps.filter((s) => Math.abs(s.mean - x[s.n]!) > 1e-9).length;
  let worst = -1;
  let move = 0;
  for (const s of steps) {
    const d = Math.abs(s.median - x[s.n]!);
    if (d > move) [worst, move] = [s.n, d];
  }
  const count = (k: number) => `${k} of ${x.length} samples`;
  const answer = worst < 0
    ? `The median filter changes nothing here. The average changes ${count(meanChanged)}.`
    : `The median turns the ${fmtMedianFilt(x[worst]!)} at sample ${worst} into ${fmtMedianFilt(steps[worst]!.median)}; the average leaves ${fmtMedianFilt(steps[worst]!.mean)} there. The median changes ${count(medianChanged)}, the average ${meanChanged}.`;
  return { input, steps, medianChanged, meanChanged, worst, burst: r, answer };
}
