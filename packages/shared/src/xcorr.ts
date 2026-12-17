/**
 * Discrete correlation of two finite sequences that both start at n = 0.
 * Cross-correlation r_xy[l] = Σₙ x[n] y[n − l]: y slid right by l samples and multiplied with x
 * (the textbook definition, so r_xy[l] = x[l] * y[−l] and r_yx[l] = r_xy[−l]). Autocorrelation is
 * r_xx[l], which is even and largest at l = 0, where it equals the energy of x. The lag of the
 * largest value estimates the delay of x behind y; dividing by √(Ex Ey) gives a value from −1 to 1.
 * Deterministic, no AI.
 */

export const XCORR_LIMITS = { maxLength: 12, maxAbs: 1000 } as const;

export type XcorrMode = 'cross' | 'auto';

export interface XcorrInput {
  x: number[];
  /** Ignored for autocorrelation (y = x). */
  y: number[];
  mode: XcorrMode;
}

export interface XcorrLag {
  lag: number;
  value: number;
  /** x[n] × y[n − lag] for every n where both exist. */
  terms: { n: number; x: number; y: number }[];
}

export interface XcorrResult {
  input: XcorrInput;
  /** Lags from −(Ny − 1) to Nx − 1. */
  lags: XcorrLag[];
  /** Lag with the largest value (the first, from the most negative lag, on a tie). */
  peak: number;
  peakValue: number;
  ex: number;
  ey: number;
  /** peakValue ÷ √(Ex Ey), or null when either signal is all zeros. */
  normalised: number | null;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-12 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showXcorr = s4;
/** A factor in a product, bracketed when negative: 2×(−1). */
export const xcorrFactor = (v: number) => (v < 0 ? `(${s4(v)})` : s4(v));

function parseSeq(text: string, name: string): { v?: number[]; error?: string } {
  const tokens = text.split(/[\s,;]+/).filter(Boolean);
  if (tokens.length === 0) return { error: `Enter the samples of ${name}, for example 1, 2, 3.` };
  if (tokens.length > XCORR_LIMITS.maxLength) return { error: `Give ${name} at most ${XCORR_LIMITS.maxLength} samples.` };
  const v: number[] = [];
  for (const t of tokens) {
    const n = Number(t.replace('−', '-'));
    if (!Number.isFinite(n)) return { error: `${name}: "${t}" is not a number.` };
    if (Math.abs(n) > XCORR_LIMITS.maxAbs) return { error: `${name}: keep every sample between −${XCORR_LIMITS.maxAbs} and ${XCORR_LIMITS.maxAbs}.` };
    v.push(n);
  }
  return { v };
}

export function parseXcorr(x: string, y: string, mode: XcorrMode): { values?: XcorrInput; error?: string } {
  const a = parseSeq(x, 'x[n]');
  if (a.error) return { error: a.error };
  if (mode === 'auto') return { values: { x: a.v!, y: a.v!, mode } };
  const b = parseSeq(y, 'y[n]');
  if (b.error) return { error: b.error };
  return { values: { x: a.v!, y: b.v!, mode } };
}

const r9 = (v: number) => Math.round(v * 1e9) / 1e9;

export function solveXcorr(input: XcorrInput): XcorrResult {
  const x = input.x;
  const y = input.mode === 'auto' ? input.x : input.y;
  const sub = input.mode === 'auto' ? 'xx' : 'xy';
  const lags: XcorrLag[] = [];
  for (let l = -(y.length - 1); l <= x.length - 1; l++) {
    const terms: XcorrLag['terms'] = [];
    for (let n = Math.max(0, l); n < Math.min(x.length, y.length + l); n++) terms.push({ n, x: x[n]!, y: y[n - l]! });
    lags.push({ lag: l, value: r9(terms.reduce((s, t) => s + t.x * t.y, 0)), terms });
  }
  let best = lags[0]!;
  for (const g of lags) if (g.value > best.value) best = g;
  const ex = r9(x.reduce((s, v) => s + v * v, 0));
  const ey = r9(y.reduce((s, v) => s + v * v, 0));
  const normalised = ex > 0 && ey > 0 ? best.value / Math.sqrt(ex * ey) : null;
  const term = (g: XcorrLag) => (g.terms.length ? g.terms.map((t) => `${s4(t.x)}×${xcorrFactor(t.y)}`).join(' + ') : '0');
  const lines = [
    `r_${sub}[l] = Σ x[n] ${input.mode === 'auto' ? 'x' : 'y'}[n − l] for lags l = ${s4(lags[0]!.lag)} to ${s4(lags.at(-1)!.lag)} (${lags.length} values)`,
    ...lags.map((g) => `l = ${s4(g.lag)}: ${term(g)} = ${s4(g.value)}`),
    input.mode === 'auto' ? `Energy Ex = Σ x[n]² = ${s4(ex)} = r_xx[0]` : `Energies Ex = ${s4(ex)}, Ey = ${s4(ey)}`,
    normalised === null ? 'One signal is all zeros, so the normalised correlation is not defined.' : `Normalised peak = ${s4(best.value)} ÷ √(${s4(ex)} × ${s4(ey)}) = ${s4(normalised)}`,
  ];
  let answer: string;
  if (input.mode === 'auto') {
    const side = lags.filter((g) => g.lag > 0).reduce<XcorrLag | null>((b, g) => (b === null || g.value > b.value ? g : b), null);
    answer = `r_xx[0] = ${s4(ex)}, the energy of x, is the largest value; the autocorrelation is even, r_xx[−l] = r_xx[l]${side ? `, and the next largest is r_xx[±${side.lag}] = ${s4(side.value)}` : ''}.`;
  } else {
    const how = best.lag === 0 ? 'x and y line up best with no shift' : best.lag > 0 ? `x looks like y delayed by ${best.lag} sample${best.lag === 1 ? '' : 's'}` : `x looks like y advanced by ${-best.lag} sample${best.lag === -1 ? '' : 's'}`;
    answer = `Peak r_xy[${s4(best.lag)}] = ${s4(best.value)}: ${how}.${normalised === null ? '' : ` Normalised peak ${s4(normalised)}.`}`;
  }
  return { input, lags, peak: best.lag, peakValue: best.value, ex, ey, normalised, lines, answer };
}
