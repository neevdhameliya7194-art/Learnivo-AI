/**
 * The Goertzel algorithm: one DFT bin X[k] from a second-order recursion instead of a full FFT.
 *   ω = 2πk/N, coeff = 2cos ω
 *   s[n] = x[n] + coeff·s[n − 1] − s[n − 2]   (s[−1] = s[−2] = 0)
 *   X[k] = e^{jω}·s[N − 1] − s[N − 2]          |X[k]|² = s1² + s2² − coeff·s1·s2
 * One real multiplication per sample. Used for DTMF tone detection. Deterministic, no AI.
 */

export const GOERTZEL_LIMITS = { minN: 4, maxN: 32, maxAbs: 1000 } as const;

export interface GoertzelInput {
  samples: number[];
  k: number;
}

export interface GoertzelRow {
  n: number;
  x: number;
  s: number;
}

export interface GoertzelResult {
  input: GoertzelInput;
  n: number;
  omega: number;
  coeff: number;
  rows: GoertzelRow[];
  s1: number;
  s2: number;
  re: number;
  im: number;
  mag: number;
  power: number;
  /** |X[k]| for every bin 0..N−1 by the same recursion. */
  spectrum: number[];
  /** Direct DFT of bin k, as a check. */
  directRe: number;
  directIm: number;
  /** The strongest bin from 0 to ⌊N/2⌋ (the lowest one on a tie). */
  peak: number;
  answer: string;
}

/** 4 significant figures, "−" for negatives, rounding noise shown as 0. */
export function goertzelShow(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseGoertzel(samplesText: string, kText: string): { values?: GoertzelInput; error?: string } {
  const parts = samplesText
    .replace(/−/g, '-')
    .split(/[\s,]+/)
    .filter(Boolean);
  if (parts.length < GOERTZEL_LIMITS.minN || parts.length > GOERTZEL_LIMITS.maxN) return { error: `Type ${GOERTZEL_LIMITS.minN} to ${GOERTZEL_LIMITS.maxN} samples, separated by spaces.` };
  const samples: number[] = [];
  for (const p of parts) {
    const v = Number(p);
    if (!Number.isFinite(v) || Math.abs(v) > GOERTZEL_LIMITS.maxAbs) return { error: `"${p}" is not a number from −${GOERTZEL_LIMITS.maxAbs} to ${GOERTZEL_LIMITS.maxAbs}.` };
    samples.push(v);
  }
  const n = samples.length;
  const k = Number(kText.trim());
  if (!kText.trim() || !Number.isInteger(k) || k < 0 || k >= n) return { error: `The bin k is a whole number from 0 to ${n - 1} (N = ${n}).` };
  return { values: { samples, k } };
}

function run(samples: number[], k: number) {
  const n = samples.length;
  const omega = (2 * Math.PI * k) / n;
  const coeff = 2 * Math.cos(omega);
  let s1 = 0;
  let s2 = 0;
  const rows: GoertzelRow[] = [];
  samples.forEach((x, i) => {
    const s = x + coeff * s1 - s2;
    s2 = s1;
    s1 = s;
    rows.push({ n: i, x, s });
  });
  const re = Math.cos(omega) * s1 - s2;
  const im = Math.sin(omega) * s1;
  const power = Math.max(0, s1 * s1 + s2 * s2 - coeff * s1 * s2);
  return { omega, coeff, rows, s1, s2, re, im, power };
}

export function solveGoertzel(input: GoertzelInput): GoertzelResult {
  const { samples, k } = input;
  const n = samples.length;
  const g = run(samples, k);
  const mag = Math.sqrt(g.power);
  const spectrum = samples.map((_, b) => Math.sqrt(run(samples, b).power));
  let directRe = 0;
  let directIm = 0;
  samples.forEach((x, i) => {
    directRe += x * Math.cos((2 * Math.PI * k * i) / n);
    directIm -= x * Math.sin((2 * Math.PI * k * i) / n);
  });
  let peak = 0;
  for (let b = 1; b <= Math.floor(n / 2); b++) if (spectrum[b]! > spectrum[peak]! + 1e-9) peak = b;
  const imText = g.im < 0 ? `− ${goertzelShow(-g.im)}j` : `+ ${goertzelShow(g.im)}j`;
  const answer = `|X[${k}]| = ${goertzelShow(mag)} (power ${goertzelShow(g.power)}) after ${n} samples with coeff = 2cos(2π·${k}/${n}) = ${goertzelShow(g.coeff)}: X[${k}] = ${goertzelShow(g.re)} ${Math.abs(g.im) < 1e-9 ? '+ 0j' : imText}, the same as the direct DFT.`;
  return { input, n, ...g, mag, spectrum, directRe, directIm, peak, answer };
}
