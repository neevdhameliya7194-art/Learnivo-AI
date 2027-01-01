/**
 * A one-dimensional Kalman filter estimating a quantity that stays (nearly) constant, from noisy
 * measurements z₁, z₂, …:
 *   predict:  x⁻ = x,  P⁻ = P + Q              (Q = process noise variance)
 *   gain:     K = P⁻ ÷ (P⁻ + R)                  (R = measurement noise variance)
 *   update:   x = x⁻ + K (z − x⁻),  P = (1 − K) P⁻
 * With Q > 0 the gain settles at K∞ = P∞⁻ ÷ (P∞⁻ + R), where P∞⁻ = (Q + √(Q² + 4QR)) ÷ 2.
 * With Q = 0 the estimate is exactly the precision-weighted average of x₀ and all measurements.
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const KALMAN_LIMITS = { maxMeasurements: 30 } as const;

export interface KalmanInput {
  x0: number;
  p0: number;
  q: number;
  r: number;
  z: number[];
}

export interface KalmanRow {
  k: number;
  z: number;
  xPrior: number;
  pPrior: number;
  gain: number;
  innovation: number;
  x: number;
  p: number;
}

export interface KalmanResult {
  input: KalmanInput;
  rows: KalmanRow[];
  /** Steady-state gain and prior/posterior variance (null when Q = 0, where the gain falls to 0). */
  kInf: number | null;
  pInf: number | null;
  /** Plain average of the measurements, for comparison. */
  mean: number;
  answer: string;
}

const toNum = (t: string) => {
  const s = t.trim().replace(/−/g, '-');
  return s ? Number(s) : NaN;
};

export function parseKalman(x0Text: string, p0Text: string, qText: string, rText: string, zText: string): { values?: KalmanInput; error?: string } {
  const x0 = toNum(x0Text);
  if (!Number.isFinite(x0)) return { error: 'Type the first guess x₀ as a number.' };
  const p0 = toNum(p0Text);
  if (!Number.isFinite(p0) || p0 <= 0) return { error: 'The first guess variance P₀ must be a number above 0 (large when you are unsure).' };
  const q = toNum(qText);
  if (!Number.isFinite(q) || q < 0) return { error: 'The process noise Q must be 0 or more.' };
  const r = toNum(rText);
  if (!Number.isFinite(r) || r <= 0) return { error: 'The measurement noise R must be a number above 0.' };
  const parts = zText
    .replace(/−/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (!parts.length) return { error: 'Type the measurements, such as 10.2 9.8 10.4.' };
  if (parts.length > KALMAN_LIMITS.maxMeasurements) return { error: `Use at most ${KALMAN_LIMITS.maxMeasurements} measurements.` };
  const z: number[] = [];
  for (const s of parts) {
    const v = Number(s);
    if (!Number.isFinite(v)) return { error: `"${s}" is not a number.` };
    z.push(v);
  }
  if ([x0, p0, q, r, ...z].some((v) => Math.abs(v) > 1e9)) return { error: 'Keep every number below 10⁹ in size.' };
  return { values: { x0, p0, q, r, z } };
}

export function solveKalman(input: KalmanInput): KalmanResult {
  const { x0, p0, q, r, z } = input;
  let x = x0;
  let p = p0;
  const rows: KalmanRow[] = [];
  for (const [i, zi] of z.entries()) {
    const xPrior = x;
    const pPrior = p + q;
    const gain = pPrior / (pPrior + r);
    const innovation = zi - xPrior;
    x = xPrior + gain * innovation;
    p = (1 - gain) * pPrior;
    rows.push({ k: i + 1, z: zi, xPrior, pPrior, gain, innovation, x, p });
  }
  let kInf: number | null = null;
  let pInf: number | null = null;
  if (q > 0) {
    const prior = (q + Math.sqrt(q * q + 4 * q * r)) / 2;
    kInf = prior / (prior + r);
    pInf = (1 - kInf) * prior;
  }
  const mean = z.reduce((s, v) => s + v, 0) / z.length;
  const last = rows[rows.length - 1]!;
  const n = z.length;
  const answer = `After ${n} measurement${n === 1 ? '' : 's'} the estimate is ${sig4(last.x)} with variance ${sig4(last.p)} (σ = ${sig4(Math.sqrt(last.p))}); the last gain was ${sig4(last.gain)}${
    kInf === null ? ', falling towards 0 because Q = 0.' : ` and the gain settles at ${sig4(kInf)}.`
  }`;
  return { input, rows, kInf, pInf, mean, answer };
}
