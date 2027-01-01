/**
 * Linear delta modulation of a sine message m(t) = Am·sin(2π·fm·t), sampled at fs with step Δ.
 *   Each sample sends one bit: 1 if m[n] ≥ the staircase mq[n−1], then mq[n] = mq[n−1] ± Δ.
 *   The staircase can climb at most Δ·fs per second; the sine's steepest slope is 2π·fm·Am.
 *   No slope overload when Δ·fs ≥ 2π·fm·Am, so Δmin = 2π·fm·Am/fs and Am,max = Δ·fs/(2π·fm).
 *   Granular noise: error spread evenly over ±Δ, power Δ²/3; after a low-pass filter of bandwidth W
 *   the noise is Δ²·W/(3·fs), and with Am at the overload limit SNR = 3·fs³/(8π²·fm²·W) (W = fm here).
 * Deterministic, no AI.
 */

export interface DeltaModInput {
  /** Message amplitude, V. */
  am: number;
  /** Message frequency, Hz. */
  fm: number;
  /** Sampling rate, kHz. */
  fs: number;
  /** Step size, V. */
  step: number;
}

export interface DeltaModResult {
  input: DeltaModInput;
  /** Bit rate, bit/s (one bit per sample). */
  bitRate: number;
  /** Samples per message period. */
  perPeriod: number;
  /** Steepest message slope 2π·fm·Am and staircase limit Δ·fs, V/s. */
  slope: number;
  limit: number;
  overload: boolean;
  /** Smallest step that avoids overload, V; largest amplitude for this step, V. */
  stepMin: number;
  amMax: number;
  /** Granular noise power Δ²/3, V². */
  noise: number;
  /** Best output SNR with Am at the limit and filter bandwidth W = fm, as a ratio and in dB. */
  snr: number;
  snrDb: number;
  /** One message period, sample by sample. */
  samples: { t: number; m: number; mq: number; bit: 0 | 1 }[];
  /** Largest |m − mq| over the period, V, and samples more than one step behind. */
  maxError: number;
  behind: number;
  /** First bits sent. */
  bits: string;
  lines: string[];
  answer: string;
}

export const DELTAMOD_EXAMPLES = [
  { label: 'Tracks the sine', am: '1', fm: '1000', fs: '64', step: '0.1' },
  { label: 'Slope overload', am: '2', fm: '1000', fs: '32', step: '0.25' },
  { label: 'Big step, granular noise', am: '0.5', fm: '500', fs: '40', step: '0.2' },
];

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showDeltaMod = s4;

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim().replace('−', '-');
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${s4(lo)} and ${s4(hi)}.` };
  return { value: v };
}

export function parseDeltaMod(am: string, fm: string, fs: string, step: string): { values?: DeltaModInput; error?: string } {
  const checks: [string, string, number, number][] = [
    [am, 'the message amplitude Am (V)', 0.001, 100],
    [fm, 'the message frequency fm (Hz)', 1, 100000],
    [fs, 'the sampling rate fs (kHz)', 0.01, 10000],
    [step, 'the step size Δ (V)', 0.0001, 100],
  ];
  const v: number[] = [];
  for (const [text, what, lo, hi] of checks) {
    const r = num(text, what, lo, hi);
    if (r.error) return { error: r.error };
    v.push(r.value!);
  }
  const [a, f, s, d] = v as [number, number, number, number];
  const ratio = (s * 1000) / f;
  if (ratio < 4) return { error: 'Sample at least 4 times per message period (fs ≥ 4·fm); delta modulation needs fs far above the Nyquist rate.' };
  if (ratio > 1000) return { error: 'Keep fs at most 1000 times fm, so one message period has at most 1000 samples to draw.' };
  return { values: { am: a, fm: f, fs: s, step: d } };
}

export function solveDeltaMod(input: DeltaModInput): DeltaModResult {
  const { am, fm, step } = input;
  const fsHz = input.fs * 1000;
  const perPeriod = fsHz / fm;
  const slope = 2 * Math.PI * fm * am;
  const limit = step * fsHz;
  const overload = limit < slope;
  const stepMin = slope / fsHz;
  const amMax = limit / (2 * Math.PI * fm);
  const noise = (step * step) / 3;
  const snr = (3 * fsHz ** 3) / (8 * Math.PI ** 2 * fm ** 3);
  const snrDb = 10 * Math.log10(snr);
  const n = Math.ceil(perPeriod);
  const samples: DeltaModResult['samples'] = [];
  let mq = 0;
  let maxError = 0;
  let behind = 0;
  for (let i = 0; i <= n; i++) {
    const t = i / fsHz;
    const m = am * Math.sin(2 * Math.PI * fm * t);
    const bit: 0 | 1 = m >= mq ? 1 : 0;
    mq += bit ? step : -step;
    const e = Math.abs(m - mq);
    if (e > maxError) maxError = e;
    if (e > step + 1e-12) behind++;
    samples.push({ t, m, mq, bit });
  }
  const bits = samples
    .slice(0, 32)
    .map((s) => s.bit)
    .join('');
  const kb = (x: number) => (x >= 1000 ? `${s4(x / 1000)} kbit/s` : `${s4(x)} bit/s`);
  const lines = [
    `Bit rate = fs = ${kb(fsHz)} (one bit per sample), ${s4(perPeriod)} samples per message period`,
    `Steepest slope of the sine = 2π·fm·Am = 2π × ${s4(fm)} × ${s4(am)} = ${s4(slope)} V/s`,
    `Fastest the staircase can climb = Δ·fs = ${s4(step)} × ${s4(fsHz)} = ${s4(limit)} V/s ${overload ? '<' : '≥'} ${s4(slope)}, so ${overload ? 'slope overload' : 'no slope overload'}`,
    `Smallest step without overload Δmin = 2π·fm·Am/fs = ${s4(stepMin)} V; largest amplitude for Δ = ${s4(step)} V is Δ·fs/(2π·fm) = ${s4(amMax)} V`,
    `Granular noise power ≈ Δ²/3 = ${s4(noise)} V² (the error swings evenly over ±Δ)`,
    `Best SNR (Am at the limit, filter W = fm) = 3·fs³/(8π²·fm³) = ${s4(snr)} = ${s4(snrDb)} dB`,
    `Over one period the staircase is at most ${s4(maxError)} V from the sine; ${behind} of ${samples.length} samples are more than one step behind`,
  ];
  const answer = overload
    ? `Slope overload: the staircase climbs at most ${s4(limit)} V/s but the sine needs ${s4(slope)} V/s. Use Δ ≥ ${s4(stepMin)} V or keep Am ≤ ${s4(amMax)} V.`
    : `No slope overload: the staircase climbs up to ${s4(limit)} V/s, enough for the sine's ${s4(slope)} V/s. The bit rate is ${kb(fsHz)}.`;
  return { input, bitRate: fsHz, perPeriod, slope, limit, overload, stepMin, amMax, noise, snr, snrDb, samples, maxError, behind, bits, lines, answer };
}
