/**
 * Spectral leakage. N samples of a tone are multiplied by a window w and go through a DFT. Bin k
 * stands for the frequency k·fs/N. Levels are 20·log10(2|X(k)| / Σw), so that a tone of amplitude 1
 * exactly on a bin reads 0 dB. A tone between two bins leaks into all of them. The weak tone counts
 * as clear when, in its own bin, it is at least 6 dB (twice) above the leak of the strong one.
 * Windows are in the periodic form used for spectra. Deterministic, no AI.
 */

export type LeakWindow = 'rect' | 'hann' | 'hamming' | 'blackman';
export const SPECLEAK_WINDOWS: { id: LeakWindow; label: string; terms: number[]; lobe: number }[] = [
  { id: 'rect', label: 'No window', terms: [1], lobe: 2 },
  { id: 'hann', label: 'Hann', terms: [0.5, 0.5], lobe: 4 },
  { id: 'hamming', label: 'Hamming', terms: [0.54, 0.46], lobe: 4 },
  { id: 'blackman', label: 'Blackman', terms: [0.42, 0.5, 0.08], lobe: 6 },
];
export const SPECLEAK_LIMITS = { rate: [1, 1000000], level: [-80, 0] } as const;
export const SPECLEAK_FLOOR = -120;

export interface SpecLeakInput {
  /** Hz, samples, Hz, Hz, dB below the first tone. */
  rate: number;
  n: 32 | 64 | 128;
  f1: number;
  f2: number;
  level: number;
  window: LeakWindow;
}

export interface SpecLeakFields {
  rate: string;
  n: 32 | 64 | 128;
  f1: string;
  f2: string;
  level: string;
  window: LeakWindow;
}

export interface SpecLeakResult {
  input: SpecLeakInput;
  /** Hz between two bins. */
  spacing: number;
  /** Place of each tone, in bins, and the nearest bin. */
  at1: number;
  at2: number;
  bin1: number;
  bin2: number;
  /** Level of both tones together, for bins 0 to N/2. */
  levels: number[];
  /** What the first tone reads in its nearest bin (0 dB is right). */
  reading: number;
  /** In the bin of the second tone: itself, and what comes from the first. */
  own: number;
  leak: number;
  margin: number;
  verdict: 'clear' | 'doubtful' | 'hidden';
  /** The same comparison for every window. */
  rows: { label: string; reading: number; leak: number; margin: number }[];
  answer: string;
}

const B: SpecLeakFields = { rate: '6400', n: 64, f1: '1050', f2: '1800', level: '-40', window: 'rect' };
export const SPECLEAK_EXAMPLES: { label: string; fields: SpecLeakFields }[] = [
  { label: 'Between bins', fields: B },
  { label: 'With Hann', fields: { ...B, window: 'hann' } },
  { label: 'On a bin', fields: { ...B, f1: '1000' } },
];

export function fmtSpecLeak(v: number): string {
  return String(Number(v.toPrecision(4)) + 0).replace('-', '−');
}

/** One decimal for levels; anything at the floor is shown as such. */
export function specLeakDb(v: number): string {
  return v <= SPECLEAK_FLOOR ? `below −${-SPECLEAK_FLOOR}` : String(Number(v.toFixed(1)) + 0).replace('-', '−');
}

export function specLeakWeights(id: LeakWindow, n: number): number[] {
  const terms = SPECLEAK_WINDOWS.find((w) => w.id === id)!.terms;
  return Array.from({ length: n }, (_, i) => terms.reduce((s, a, k) => s + (k % 2 ? -a : a) * Math.cos((2 * Math.PI * k * i) / n), 0));
}

/** Level in dB of the samples x in bin k. */
function levelAt(x: number[], w: number[], k: number): number {
  let [re, im, sum] = [0, 0, 0];
  for (let i = 0; i < x.length; i++) {
    const turn = (2 * Math.PI * ((k * i) % x.length)) / x.length;
    re += x[i]! * w[i]! * Math.cos(turn);
    im -= x[i]! * w[i]! * Math.sin(turn);
    sum += w[i]!;
  }
  return Math.max(SPECLEAK_FLOOR, 20 * Math.log10(Math.max(1e-12, (2 * Math.hypot(re, im)) / sum)));
}

export function parseSpecLeak(f: SpecLeakFields): { values?: SpecLeakInput; error?: string } {
  const num = (s: string) => {
    const t = s.trim().replace('−', '-');
    return /^-?\d*\.?\d+$/.test(t) ? Number(t) : NaN;
  };
  const [rate, f1, f2, level] = [num(f.rate), num(f.f1), num(f.f2), num(f.level)] as [number, number, number, number];
  const L = SPECLEAK_LIMITS;
  if (!(rate >= L.rate[0] && rate <= L.rate[1])) return { error: `The sampling rate must be a number from ${L.rate[0]} to ${L.rate[1]} Hz.` };
  const space = rate / f.n;
  for (const [name, v] of [['strong', f1], ['weak', f2]] as const) {
    if (!(v >= space && v <= rate / 2 - space)) return { error: `The ${name} tone must lie between ${fmtSpecLeak(space)} and ${fmtSpecLeak(rate / 2 - space)} Hz here (one bin away from 0 and from half the sampling rate).` };
  }
  if (!(level >= L.level[0] && level <= L.level[1])) return { error: `The level of the weak tone must be from −${-L.level[0]} to ${L.level[1]} dB.` };
  if (Math.round(f1 / space) === Math.round(f2 / space)) return { error: 'Both tones fall into the same bin, so they cannot be told apart. Use more samples or move one.' };
  return { values: { rate, n: f.n, f1, f2, level, window: f.window } };
}

export function solveSpecLeak(input: SpecLeakInput): SpecLeakResult {
  const { rate, n, f1, f2, level, window } = input;
  const spacing = rate / n;
  const [at1, at2] = [f1 / spacing, f2 / spacing];
  const [bin1, bin2] = [Math.round(at1), Math.round(at2)];
  const tone = (at: number, size: number) => Array.from({ length: n }, (_, i) => size * Math.cos((2 * Math.PI * at * i) / n));
  const one = tone(at1, 1);
  const two = tone(at2, 10 ** (level / 20));
  const both = one.map((v, i) => v + two[i]!);
  const judge = (id: LeakWindow) => {
    const w = specLeakWeights(id, n);
    const [reading, own, leak] = [levelAt(one, w, bin1), levelAt(two, w, bin2), levelAt(one, w, bin2)];
    return { reading, own, leak, margin: own - leak };
  };
  const { reading, own, leak, margin } = judge(window);
  const w = specLeakWeights(window, n);
  const levels = Array.from({ length: n / 2 + 1 }, (_, k) => levelAt(both, w, k));
  const verdict = margin >= 6 ? 'clear' : margin >= 0 ? 'doubtful' : 'hidden';
  const d = specLeakDb;
  const end = verdict === 'clear' ? 'so it can be seen' : verdict === 'doubtful' ? 'which is too close to be sure of it' : 'so it is hidden';
  const start = `In bin ${bin2} the weak tone gives ${d(own)} dB and the strong one leaks ${d(leak)} dB`;
  const answer = leak <= SPECLEAK_FLOOR ? `${start}: nothing hides the weak tone.` : `${start}: the weak tone is ${Number(Math.abs(margin).toFixed(1))} dB ${margin >= 0 ? 'above' : 'below'} the leak, ${end}.`;
  const rows = SPECLEAK_WINDOWS.map((q) => ({ label: q.label, ...judge(q.id) }));
  return { input, spacing, at1, at2, bin1, bin2, levels, reading, own, leak, margin, verdict, rows, answer };
}
