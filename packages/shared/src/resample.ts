/**
 * Changing a sampling rate by L/M: put L − 1 zeros after every sample, low-pass filter, keep every
 * M-th sample. Follows cosine tones through each stage: the images the zeros create, what the
 * filter keeps, and the aliases that appear if the filter is left out. Deterministic, no AI.
 */

export const RESAMPLE_LIMITS = { maxFactor: 8, maxTones: 4, maxFs: 1000000 } as const;

export interface ResampleInput {
  fs: number;
  /** Up and down factors with common factors removed. */
  up: number;
  down: number;
  tones: number[];
  filter: boolean;
}

export interface ResampleLine {
  f: number;
  amp: number;
  /** The tones it comes from. */
  from: number[];
  /** Present in the input at this frequency. */
  original: boolean;
  /** A real tone with a false one landing on top of it. */
  mixed?: boolean;
}

export interface ResampleResult {
  input: ResampleInput;
  midRate: number;
  outRate: number;
  cutoff: number;
  /** Spectrum at the high rate, after the zeros go in and before any filter. */
  mid: ResampleLine[];
  /** Spectrum at the output rate. */
  out: ResampleLine[];
  kept: number[];
  lost: number[];
  steps: string[];
  answer: string;
}

export function resampleShow(v: number): string {
  return String(Number(v.toFixed(2)));
}

export function parseResample(fs: string, up: string, down: string, tones: string, filter: boolean): { values?: ResampleInput; error?: string } {
  const L = RESAMPLE_LIMITS;
  const whole = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t) : NaN);
  const f = whole(fs);
  if (!(f >= 1 && f <= L.maxFs)) return { error: `The sampling rate is a whole number of hertz from 1 to ${L.maxFs}.` };
  const [u, d] = [whole(up), whole(down)];
  if (!(u >= 1 && u <= L.maxFactor && d >= 1 && d <= L.maxFactor)) return { error: `L and M are whole numbers from 1 to ${L.maxFactor}.` };
  const ts = tones.split(/[\s,;]+/).filter(Boolean).map(whole);
  if (!ts.length) return { error: 'Type the frequency of at least one tone.' };
  if (ts.length > L.maxTones) return { error: `Use at most ${L.maxTones} tones.` };
  if (ts.some((t) => !(t >= 1))) return { error: 'Tones are whole numbers of hertz, at least 1.' };
  const high = ts.find((t) => 2 * t >= f);
  if (high !== undefined) return { error: `${high} Hz is not below half the sampling rate (${resampleShow(f / 2)} Hz), so these samples cannot hold it.` };
  if (new Set(ts).size < ts.length) return { error: 'The same tone is listed twice.' };
  const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
  const g = gcd(u, d);
  return { values: { fs: f, up: u / g, down: d / g, tones: ts.sort((a, b) => a - b), filter } };
}

/** The frequency from 0 to half the rate that gives the same samples. */
export function foldTone(f: number, rate: number): number {
  const r = f % rate;
  return Math.min(r, rate - r);
}

function merge(lines: ResampleLine[]): ResampleLine[] {
  const out: ResampleLine[] = [];
  for (const l of [...lines].sort((a, b) => a.f - b.f)) {
    const same = out.find((o) => Math.abs(o.f - l.f) < 1e-6);
    if (!same) out.push({ ...l, from: [...l.from] });
    else {
      same.amp += l.amp;
      if (same.original !== l.original) same.mixed = true;
      same.original ||= l.original;
      for (const t of l.from) if (!same.from.includes(t)) same.from.push(t);
    }
  }
  return out;
}

export function solveResample(input: ResampleInput): ResampleResult {
  const s = resampleShow;
  const { fs, up: L, down: M, tones, filter } = input;
  const midRate = fs * L;
  const outRate = midRate / M;
  const cutoff = Math.min(fs, outRate) / 2;
  const mid = merge(tones.flatMap((t) => Array.from({ length: L }, (_, k) => ({ f: foldTone(t + k * fs, midRate), amp: 1 / L, from: [t], original: k === 0 }))));
  // Compare in whole numbers: t < fs·L/(2M).
  const kept = tones.filter((t) => 2 * t * M < fs * L);
  const lost = tones.filter((t) => !kept.includes(t));
  const out: ResampleLine[] = filter
    ? kept.map((t) => ({ f: t, amp: 1, from: [t], original: true }))
    : merge(mid.map((l) => ({ ...l, from: [...l.from], f: foldTone(l.f, outRate), original: l.original && kept.some((t) => Math.abs(t - l.f) < 1e-6) })));
  const hz = (xs: readonly number[]) => xs.map(s).join(', ');
  const images = mid.filter((l) => !l.original).map((l) => l.f);
  const stray = out.filter((l) => !l.original).map((l) => l.f);
  const mixed = out.filter((l) => l.mixed).map((l) => l.f);
  const steps = [
    `The input has ${s(fs)} samples a second and holds tones up to ${s(fs / 2)} Hz.`,
    L === 1 ? 'L = 1, so no zeros are added and there are no images.' : `Put ${L - 1} zero${L === 2 ? '' : 's'} after every sample: the rate is ${L} × ${s(fs)} = ${s(midRate)} Hz. Images appear at ${hz(images)} Hz, and every line has 1/${L} of its height.`,
    filter
      ? `Low-pass filter at ${s(cutoff)} Hz, half the smaller of ${s(fs)} and ${s(outRate)}, with gain ${L}. ${lost.length ? `It has to remove the tone${lost.length === 1 ? '' : 's'} at ${hz(lost)} Hz.` : L === 1 ? 'Every tone passes.' : 'Every tone passes and the images go.'}`
      : `No filter: it should have cut at ${s(cutoff)} Hz with gain ${L}.`,
    `${M === 1 ? 'M = 1, so every sample is kept' : `Keep 1 sample in ${M}`}: the output rate is ${s(midRate)}/${M} = ${s(outRate)} Hz. ${out.length ? `Lines at ${hz(out.map((l) => l.f))} Hz.` : 'Nothing is left.'}${stray.length ? ` False: ${hz(stray)} Hz.` : ''}${mixed.length ? ` A false tone also lands on the real one at ${hz(mixed)} Hz.` : ''}`,
  ];
  const change = `${s(fs)} Hz × ${L}/${M} = ${s(outRate)} Hz.`;
  const answer = filter
    ? `${change} With the filter at ${s(cutoff)} Hz, ${kept.length ? `${hz(kept)} Hz ${kept.length === 1 ? 'is' : 'are'} kept` : 'nothing is kept'}${lost.length ? ` and ${hz(lost)} Hz ${lost.length === 1 ? 'is' : 'are'} removed` : ''}.`
    : `${change} Without the filter, ${stray.length ? `${stray.length === 1 ? 'a false tone appears' : 'false tones appear'} at ${hz(stray)} Hz` : mixed.length ? `a false tone lands on the real one at ${hz(mixed)} Hz` : 'nothing goes wrong here'}.`;
  return { input, midRate, outRate, cutoff, mid, out, kept, lost, steps, answer };
}
