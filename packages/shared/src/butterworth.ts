/**
 * Analog Butterworth filter design from a specification: passband edge fp with at most Ap dB of
 * loss, stopband edge fs with at least As dB. Gives the least order n, the cutoff (chosen to meet
 * the passband exactly), the normalised poles on the unit circle, the factored prototype
 * polynomial, and the loss at the band edges. Low-pass and high-pass. Deterministic, no AI.
 */

export type ButterKind = 'lowpass' | 'highpass';

export interface ButterInput {
  kind: ButterKind;
  /** Hz. */
  fp: number;
  fs: number;
  /** dB, both positive. */
  ap: number;
  as: number;
}

export interface ButterResult {
  input: ButterInput;
  /** The order before rounding up, and the order used. */
  nExact: number;
  n: number;
  /** Cutoff (−3 dB) frequency in Hz meeting the passband exactly, and the one meeting the stopband exactly. */
  fc: number;
  fcStop: number;
  /** Loss (dB) at fp and fs with the chosen fc. */
  lossAtFp: number;
  lossAtFs: number;
  /** Normalised left-half-plane poles (real, imaginary). */
  poles: [number, number][];
  /** Normalised prototype as factors, e.g. "(s + 1)(s² + 1s + 1)". */
  factors: string;
  lines: string[];
  answer: string;
}

export const BUTTER_LIMITS = { maxOrder: 20, maxHz: 1e12 } as const;

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showButter = s4;

function num(t: string): number {
  const x = t.trim().replace(/−/g, '-');
  return x === '' ? NaN : Number(x);
}

/** Loss in dB of an order-n Butterworth with cutoff fc at frequency f. */
export function butterLoss(kind: ButterKind, n: number, fc: number, f: number): number {
  const ratio = kind === 'lowpass' ? f / fc : fc / f;
  return 10 * Math.log10(1 + ratio ** (2 * n));
}

function orderOf(input: ButterInput): number {
  const { kind, fp, fs, ap, as } = input;
  const sel = kind === 'lowpass' ? fs / fp : fp / fs;
  return Math.log10((10 ** (as / 10) - 1) / (10 ** (ap / 10) - 1)) / (2 * Math.log10(sel));
}

export function parseButterworth(kind: ButterKind, fp: string, fs: string, ap: string, as: string): { values?: ButterInput; error?: string } {
  const P = num(fp);
  if (!Number.isFinite(P) || P <= 0 || P > BUTTER_LIMITS.maxHz) return { error: 'Type the passband edge fp in Hz (above 0).' };
  const S = num(fs);
  if (!Number.isFinite(S) || S <= 0 || S > BUTTER_LIMITS.maxHz) return { error: 'Type the stopband edge fs in Hz (above 0).' };
  if (kind === 'lowpass' && S <= P) return { error: 'For a low-pass filter the stopband edge fs must be above the passband edge fp.' };
  if (kind === 'highpass' && S >= P) return { error: 'For a high-pass filter the stopband edge fs must be below the passband edge fp.' };
  const A = num(ap);
  if (!Number.isFinite(A) || A <= 0 || A > 100) return { error: 'Type the largest passband loss Ap in dB (above 0, up to 100).' };
  const B = num(as);
  if (!Number.isFinite(B) || B <= 0 || B > 300) return { error: 'Type the least stopband loss As in dB (above 0, up to 300).' };
  if (B <= A) return { error: 'The stopband loss As must be larger than the passband loss Ap.' };
  const values = { kind, fp: P, fs: S, ap: A, as: B };
  const n = Math.ceil(orderOf(values) - 1e-9);
  if (n > BUTTER_LIMITS.maxOrder) return { error: `This needs order ${n}; widen the gap between fp and fs or relax Ap and As (the lab goes up to order ${BUTTER_LIMITS.maxOrder}).` };
  return { values };
}

export function solveButterworth(input: ButterInput): ButterResult {
  const { kind, fp, fs, ap, as } = input;
  const nExact = orderOf(input);
  const n = Math.max(1, Math.ceil(nExact - 1e-9));
  const ep = 10 ** (ap / 10) - 1;
  const es = 10 ** (as / 10) - 1;
  const fc = kind === 'lowpass' ? fp / ep ** (1 / (2 * n)) : fp * ep ** (1 / (2 * n));
  const fcStop = kind === 'lowpass' ? fs / es ** (1 / (2 * n)) : fs * es ** (1 / (2 * n));
  const lossAtFp = butterLoss(kind, n, fc, fp);
  const lossAtFs = butterLoss(kind, n, fc, fs);
  const poles: [number, number][] = [];
  for (let k = 1; k <= n; k++) {
    const ang = (Math.PI * (2 * k + n - 1)) / (2 * n);
    poles.push([Math.cos(ang), Math.sin(ang)]);
  }
  const parts: string[] = [];
  if (n % 2 === 1) parts.push('(s + 1)');
  for (let k = 1; k <= Math.floor(n / 2); k++) {
    const b = s4(2 * Math.sin(((2 * k - 1) * Math.PI) / (2 * n)));
    parts.push(`(s² + ${b === '1' ? '' : b}s + 1)`);
  }
  const factors = parts.join('');
  const sel = kind === 'lowpass' ? fs / fp : fp / fs;
  const word = kind === 'lowpass' ? 'low-pass' : 'high-pass';
  const ord = (k: number) => `${k}${k % 10 === 1 && k % 100 !== 11 ? 'st' : k % 10 === 2 && k % 100 !== 12 ? 'nd' : k % 10 === 3 && k % 100 !== 13 ? 'rd' : 'th'}`;
  const lines = [
    `Selectivity ${kind === 'lowpass' ? 'fs ÷ fp' : 'fp ÷ fs'} = ${s4(sel)}; 10^(Ap/10) − 1 = ${s4(ep)}, 10^(As/10) − 1 = ${s4(es)}`,
    `n ≥ log10(${s4(es)} ÷ ${s4(ep)}) ÷ (2 log10 ${s4(sel)}) = ${s4(nExact)}, so n = ${n}`,
    kind === 'lowpass'
      ? `Cutoff to meet the passband exactly: fc = fp ÷ (10^(Ap/10) − 1)^(1/2n) = ${s4(fc)} Hz (meeting the stopband exactly instead: ${s4(fcStop)} Hz)`
      : `Cutoff to meet the passband exactly: fc = fp × (10^(Ap/10) − 1)^(1/2n) = ${s4(fc)} Hz (meeting the stopband exactly instead: ${s4(fcStop)} Hz)`,
    `Loss with this fc: ${s4(lossAtFp)} dB at fp (allowed ${s4(ap)} dB), ${s4(lossAtFs)} dB at fs (needed ${s4(as)} dB)`,
    `Normalised poles s_k = e^(jπ(2k + n − 1)/2n): ${poles.map(([re, im]) => `${s4(re)}${im < -5e-10 ? ' − ' : ' + '}j${s4(Math.abs(im))}`).join(', ')}`,
    `Normalised prototype denominator: ${factors}; then replace s by ${kind === 'lowpass' ? 's ÷ ωc' : 'ωc ÷ s'} with ωc = 2πfc = ${s4(2 * Math.PI * fc)} rad/s`,
  ];
  const answer = `A ${ord(n)}-order Butterworth ${word} filter with fc = ${s4(fc)} Hz meets the specification: ${s4(lossAtFs)} dB of loss at ${s4(fs)} Hz.`;
  return { input, nExact, n, fc, fcStop, lossAtFp, lossAtFs, poles, factors, lines, answer };
}
