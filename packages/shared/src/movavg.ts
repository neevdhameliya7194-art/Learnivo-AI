/**
 * The M-point moving-average filter, y[n] = (x[n] + x[n − 1] + … + x[n − M + 1]) / M: the
 * simplest FIR low-pass filter. Its gain at frequency f with sampling frequency fs is
 *   |H(f)| = | sin(πfM/fs) / (M · sin(πf/fs)) |,   and 1 at f = 0.
 * It removes every multiple of fs/M completely (a whole number of cycles fits in the window),
 * delays everything by (M − 1)/2 samples (linear phase), and divides the power of white noise
 * by M. Deterministic, no AI.
 */

export const MOVAVG_LIMITS = { minPoints: 2, maxPoints: 64, maxFs: 1e9, maxShown: 64 } as const;

export interface MovAvgInput {
  /** Number of samples averaged, M. */
  points: number;
  /** Sampling frequency in Hz. */
  fs: number;
  /** Frequency of the test signal in Hz, from 0 to fs/2. */
  f: number;
}

export interface MovAvgResult {
  input: MovAvgInput;
  /** |H(f)|, from 0 to 1. */
  gain: number;
  /** 20·log10 of the gain, or null when the gain is 0. */
  gainDb: number | null;
  /** True when f is a multiple of fs/M, so the filter removes it. */
  removed: boolean;
  delaySamples: number;
  delaySeconds: number;
  /** Frequencies removed completely, k·fs/M up to fs/2. */
  nulls: number[];
  /** Where the gain first falls to 1/√2 (−3 dB). */
  cutoff: number;
  /** White-noise rms is divided by √M. */
  noiseFactor: number;
  noiseDb: number;
  /** The test signal cos(2πfn/fs) and the filter's output, sample by sample. */
  x: number[];
  y: number[];
  working: string;
  answer: string;
}

export const MOVAVG_EXAMPLES = [
  { label: '5 points, 50 Hz', points: '5', fs: '1000', f: '50' },
  { label: 'Removing 50 Hz hum', points: '20', fs: '1000', f: '50' },
  { label: 'Side lobe', points: '8', fs: '8000', f: '1500' },
  { label: 'Two points at fs/2', points: '2', fs: '100', f: '50' },
] as const;

export function fmtMovAvg(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** A time in s, ms or µs with four figures. */
export function movAvgTime(seconds: number): string {
  if (seconds === 0) return '0 s';
  if (seconds >= 1) return `${fmtMovAvg(seconds)} s`;
  if (seconds >= 1e-3) return `${fmtMovAvg(seconds * 1e3)} ms`;
  return `${fmtMovAvg(seconds * 1e6)} µs`;
}

/** |H(f)| of the M-point moving average; exactly 0 at the multiples of fs/M. */
export function movAvgGain(points: number, f: number, fs: number): number {
  const cycles = (f * points) / fs;
  const whole = Math.round(cycles);
  if (Math.abs(cycles - whole) < 1e-9) {
    // A whole number of cycles in the window: the average is 0, unless every sample is the same (f a multiple of fs).
    const perSample = f / fs;
    return Math.abs(perSample - Math.round(perSample)) < 1e-9 ? 1 : 0;
  }
  return Math.abs(Math.sin(Math.PI * cycles) / (points * Math.sin((Math.PI * f) / fs)));
}

function movAvgNumber(text: string): number | undefined {
  const t = text.trim();
  if (!/^\d*\.?\d+(?:e[-+]?\d+)?$/i.test(t)) return undefined;
  return Number(t);
}

export function parseMovAvg(pointsText: string, fsText: string, fText: string): { values?: MovAvgInput; error?: string } {
  const L = MOVAVG_LIMITS;
  const points = Number(pointsText.trim());
  if (!/^\d+$/.test(pointsText.trim()) || points < L.minPoints || points > L.maxPoints) return { error: `The number of points M is a whole number from ${L.minPoints} to ${L.maxPoints}.` };
  const fs = movAvgNumber(fsText);
  if (fs === undefined || !(fs > 0) || fs > L.maxFs) return { error: 'The sampling frequency is a number of hertz above 0, such as 1000.' };
  const f = movAvgNumber(fText);
  if (f === undefined) return { error: 'The signal frequency is a number of hertz, such as 50 (0 means a steady level).' };
  if (f > fs / 2) return { error: `The signal frequency must be at most half the sampling frequency (${fmtMovAvg(fs / 2)} Hz); above that it would alias.` };
  return { values: { points, fs, f } };
}

export function solveMovAvg(input: MovAvgInput): MovAvgResult {
  const { points: M, fs, f } = input;
  const gain = movAvgGain(M, f, fs);
  const removed = gain === 0;
  const gainDb = removed ? null : 20 * Math.log10(gain);
  const delaySamples = (M - 1) / 2;
  const delaySeconds = delaySamples / fs;
  const nulls: number[] = [];
  for (let k = 1; k * 2 <= M; k++) nulls.push((k * fs) / M);
  // The gain falls steadily from 1 to 0 across the main lobe (0 to fs/M): bisect for 1/√2.
  let lo = 0;
  let hi = fs / M;
  for (let i = 0; i < 80; i++) {
    const mid = (lo + hi) / 2;
    if (movAvgGain(M, mid, fs) > Math.SQRT1_2) lo = mid;
    else hi = mid;
  }
  const cutoff = (lo + hi) / 2;
  const noiseFactor = Math.sqrt(M);
  const noiseDb = 10 * Math.log10(M);
  const shown = Math.min(MOVAVG_LIMITS.maxShown, f > 0 ? Math.max(2 * M + 8, Math.ceil((2 * fs) / f) + M) : 2 * M + 8);
  const x = Array.from({ length: shown }, (_, n) => Math.cos((2 * Math.PI * f * n) / fs));
  const y = x.map((_, n) => {
    let sum = 0;
    for (let k = 0; k < M && k <= n; k++) sum += x[n - k]!;
    return sum / M;
  });
  const fm = fmtMovAvg;
  const hz = (v: number) => `${fm(v)} Hz`;
  const working = f === 0
    ? 'At 0 Hz every sample is the same, so the average is that same value: |H| = 1.'
    : removed
      ? `${fm(f)} × ${M} ÷ ${fm(fs)} = ${fm((f * M) / fs)} whole cycle${Math.round((f * M) / fs) === 1 ? '' : 's'} in the window, so the ${M} samples average to 0: |H| = 0.`
      : `|H| = |sin(π × ${fm(f)} × ${M} ÷ ${fm(fs)}) ÷ (${M} × sin(π × ${fm(f)} ÷ ${fm(fs)}))| = ${fm(gain)}`;
  const pass = removed
    ? `removes ${hz(f)} completely (gain 0)`
    : f === 0
      ? 'passes a steady level unchanged (gain 1, 0 dB)'
      : `passes ${hz(f)} with gain ${fm(gain)} (${fm(gainDb!)} dB)`;
  const others = nulls.filter((v) => Math.abs(v - f) > 1e-9 * fs);
  const list = others.length <= 3 ? others.map(hz).join(others.length === 2 ? ' and ' : ', ').replace(/, ([^,]*)$/, ' and $1') : `${hz(others[0]!)}, ${hz(others[1]!)} and so on up to ${hz(others.at(-1)!)}`;
  const answer = [
    `${/^(8|11|18)/.test(String(M)) ? 'An' : 'A'} ${M}-point moving average sampled at ${hz(fs)} ${pass} and delays every frequency by ${fm(delaySamples)} sample${delaySamples === 1 ? '' : 's'} (${movAvgTime(delaySeconds)}).`,
    others.length ? `It ${removed ? 'also removes' : 'removes'} ${list}, is 3 dB down at ${hz(cutoff)}, and divides random noise by √${M} = ${fm(noiseFactor)} (${fm(noiseDb)} dB).` : `It is 3 dB down at ${hz(cutoff)} and divides random noise by √${M} = ${fm(noiseFactor)} (${fm(noiseDb)} dB).`,
  ].join(' ');
  return { input, gain, gainDb, removed, delaySamples, delaySeconds, nulls, cutoff, noiseFactor, noiseDb, x, y, working, answer };
}
