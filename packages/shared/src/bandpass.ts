/**
 * Bandpass (under-) sampling: a band fL to fH, B = fH − fL wide, can be sampled far below 2fH
 * if no multiple of fs/2 falls inside the band. For each whole n from 1 to ⌊fH/B⌋:
 *   2fH/n ≤ fs ≤ 2fL/(n − 1)
 * The band then lands in 0 to fs/2, the right way round for odd n and reversed for even n.
 * All frequencies are in MHz. Deterministic, no AI.
 */

export const BANDPASS_LIMITS = { max: 10000, maxZones: 40 } as const;

export interface BandpassInput {
  lo: number;
  hi: number;
  fs: number;
  tone: number;
}

export interface BandpassRange {
  n: number;
  from: number;
  /** Infinity for n = 1. */
  to: number;
  reversed: boolean;
}

export interface BandpassResult {
  input: BandpassInput;
  width: number;
  half: number;
  nMax: number;
  ranges: BandpassRange[];
  minRate: number;
  /** The range the chosen rate belongs to, or null when the band folds onto itself. */
  range: BandpassRange | null;
  /** Fold points (multiples of fs/2) strictly inside the band. */
  folds: number[];
  /** Where the band lands, lowest and highest frequency after sampling. */
  landLo: number;
  landHi: number;
  /** Where the lower and the upper edge land. */
  loAt: number;
  hiAt: number;
  toneAt: number;
  answer: string;
}

export const BANDPASS_EXAMPLES = [
  { label: '20–25 MHz band', lo: '20', hi: '25', fs: '17.5', tone: '21' },
  { label: 'Reversed', lo: '20', hi: '25', fs: '30', tone: '21' },
  { label: 'Bad rate', lo: '20', hi: '25', fs: '22', tone: '21' },
  { label: 'FM radio', lo: '88', hi: '108', fs: '43.5', tone: '98.3' },
] as const;

export function fmtBand(v: number): string {
  return String(Number(v.toPrecision(4)));
}

/** The frequency from 0 to fs/2 that has the same samples as f. */
export function foldFrequency(f: number, fs: number): number {
  const m = f - fs * Math.floor(f / fs);
  return Math.min(m, fs - m);
}

export function parseBandpass(t: { lo: string; hi: string; fs: string; tone: string }): { values?: BandpassInput; error?: string } {
  const L = BANDPASS_LIMITS;
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const [lo, hi, fs, tone] = [num(t.lo), num(t.hi), num(t.fs), num(t.tone)];
  if (!(lo >= 0 && hi >= 0 && lo <= L.max && hi <= L.max)) return { error: `The band edges are numbers of MHz from 0 to ${L.max}.` };
  if (!(hi > lo)) return { error: 'The upper edge must be above the lower edge.' };
  if (!(fs > 0 && fs <= 4 * L.max)) return { error: `The sampling rate is a number of MHz above 0, up to ${4 * L.max}.` };
  if (hi / (hi - lo) > L.maxZones) return { error: `The band is too narrow to draw: keep the upper edge within ${L.maxZones} times the bandwidth.` };
  if (hi / (fs / 2) > L.maxZones) return { error: `That rate is too low to draw. Use at least ${fmtBand((2 * hi) / L.maxZones)} MHz here.` };
  if (!(tone >= lo && tone <= hi)) return { error: `The test tone must lie inside the band, ${fmtBand(lo)} to ${fmtBand(hi)} MHz.` };
  return { values: { lo, hi, fs, tone } };
}

export function solveBandpass(input: BandpassInput): BandpassResult {
  const { lo, hi, fs, tone } = input;
  const eps = 1e-9;
  const width = hi - lo;
  const half = fs / 2;
  const nMax = Math.floor(hi / width + eps);
  const ranges: BandpassRange[] = Array.from({ length: nMax }, (_, i) => ({ n: i + 1, from: (2 * hi) / (i + 1), to: i === 0 ? Infinity : (2 * lo) / i, reversed: i % 2 === 1 }));
  const range = ranges.find((r) => fs >= r.from * (1 - eps) && fs <= r.to * (1 + eps)) ?? null;
  const folds: number[] = [];
  for (let k = Math.max(1, Math.floor(lo / half)); k * half < hi * (1 - eps); k++) if (k * half > lo * (1 + eps)) folds.push(k * half);
  const loAt = foldFrequency(lo, fs);
  const hiAt = foldFrequency(hi, fs);
  // A fold point inside the band lands on 0 or on fs/2, so it can be an end of the landing band.
  const ends = [loAt, hiAt, ...folds.map((f) => foldFrequency(f, fs))];
  const landLo = Math.min(...ends);
  const landHi = Math.max(...ends);
  const f = fmtBand;
  const answer = range
    ? `${f(fs)} MHz works: the band lands on ${f(landLo)} to ${f(landHi)} MHz${range.reversed ? ', reversed' : ''}, with no overlap.`
    : `${f(fs)} MHz does not work: the band folds onto itself at ${folds.map(f).join(', ')} MHz.`;
  return { input, width, half, nMax, ranges, minRate: ranges[nMax - 1]!.from, range, folds, landLo, landHi, loAt, hiAt, toneAt: foldFrequency(tone, fs), answer };
}
