/**
 * Second-order digital notch filter: takes out one frequency, such as 50 Hz mains hum, and leaves the
 * rest. Designed so that the −3 dB width is exact. Deterministic, no AI.
 */

export interface NotchFiltInput {
  /** Samples per second. */
  fs: number;
  /** Frequency to remove, in Hz. */
  f0: number;
  /** Width between the −3 dB points, in Hz. */
  bw: number;
  /** Frequency of the wanted signal, in Hz. */
  keep: number;
}

export interface NotchFiltResult {
  input: NotchFiltInput;
  /** y[n] = b0·x[n] + b1·x[n−1] + b2·x[n−2] − a1·y[n−1] − a2·y[n−2] */
  b: [number, number, number];
  a: [number, number];
  /** Angle of the zeros in degrees. */
  angle: number;
  /** Radius of the slowest pole. */
  radius: number;
  /** −3 dB frequencies. */
  low: number;
  high: number;
  /** Gain at the wanted frequency. */
  gainKeep: number;
  /** Samples until the ringing falls to 1%. */
  settle: number;
  answer: string;
}

export const NOTCHFILT_EXAMPLES: { label: string; fs: string; f0: string; bw: string; keep: string }[] = [
  { label: 'Hum in an ECG', fs: '500', f0: '50', bw: '4', keep: '5' },
  { label: 'Wide and fast', fs: '500', f0: '50', bw: '30', keep: '5' },
  { label: 'Too close', fs: '500', f0: '50', bw: '20', keep: '45' },
];

export function fmtNotchFilt(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseNotchFilt(t: { fs: string; f0: string; bw: string; keep: string }): { values?: NotchFiltInput; error?: string } {
  const n = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const v = { fs: n(t.fs), f0: n(t.f0), bw: n(t.bw), keep: n(t.keep) };
  const f = fmtNotchFilt;
  if (!(v.fs >= 10 && v.fs <= 200000)) return { error: 'The sampling rate is from 10 to 200000 Hz.' };
  if (!(v.f0 >= v.fs / 100 && v.f0 <= 0.45 * v.fs)) return { error: `Remove a frequency from ${f(v.fs / 100)} to ${f(0.45 * v.fs)} Hz at this sampling rate.` };
  if (!(v.bw >= v.fs / 1000 && v.bw <= v.fs / 10)) return { error: `The width is from ${f(v.fs / 1000)} to ${f(v.fs / 10)} Hz at this sampling rate.` };
  if (!(v.keep > 0 && v.keep < v.fs / 2)) return { error: `The wanted signal is above 0 and below ${f(v.fs / 2)} Hz, half the sampling rate.` };
  return { values: v };
}

export function notchFiltGain(r: Pick<NotchFiltResult, 'b' | 'a'>, fs: number, hz: number): number {
  const w = (2 * Math.PI * hz) / fs;
  const size = (p: number, q: number, s: number) => Math.hypot(p + q * Math.cos(w) + s * Math.cos(2 * w), q * Math.sin(w) + s * Math.sin(2 * w));
  return size(...r.b) / size(1, r.a[0], r.a[1]);
}

export function notchFiltRun(r: Pick<NotchFiltResult, 'b' | 'a'>, x: number[]): number[] {
  const y: number[] = [];
  x.forEach((v, i) => y.push(r.b[0] * v + r.b[1] * (x[i - 1] ?? 0) + r.b[2] * (x[i - 2] ?? 0) - r.a[0] * (y[i - 1] ?? 0) - r.a[1] * (y[i - 2] ?? 0)));
  return y;
}

export function solveNotchFilt(input: NotchFiltInput): NotchFiltResult {
  const { fs, f0, bw, keep } = input;
  const w0 = (2 * Math.PI * f0) / fs;
  const beta = Math.tan((Math.PI * bw) / fs);
  const g = 1 / (1 + beta);
  const b: [number, number, number] = [g, -2 * g * Math.cos(w0), g];
  const a: [number, number] = [-2 * g * Math.cos(w0), 2 * g - 1];
  const disc = a[0] ** 2 - 4 * a[1];
  const radius = disc < 0 ? Math.sqrt(a[1]) : (Math.abs(a[0]) + Math.sqrt(disc)) / 2;
  const c = Math.cos(w0);
  // The −3 dB points are where cos w − cos w0 = ± β·sin w.
  const phase = Math.atan(beta);
  const base = Math.acos(c * Math.cos(phase));
  const hz = (w: number) => (w * fs) / (2 * Math.PI);
  const [low, high] = [hz(base - phase), hz(base + phase)];
  const gainKeep = notchFiltGain({ b, a }, fs, keep);
  const settle = Math.ceil(Math.log(0.01) / Math.log(radius));
  const f = fmtNotchFilt;
  const pct = 100 * gainKeep;
  return {
    input,
    b,
    a,
    angle: (360 * f0) / fs,
    radius,
    low,
    high,
    gainKeep,
    settle,
    answer: `The filter removes ${f(f0)} Hz completely and keeps ${pct < 0.01 ? '0' : f(pct)}% of a ${f(keep)} Hz signal. It needs about ${f((1000 * settle) / fs)} ms to settle.`,
  };
}
