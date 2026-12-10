/**
 * Fourier series of three standard periodic waves (odd, so only sine terms), their partial sums,
 * and how much of the power the first harmonics carry (Parseval). Deterministic, no AI.
 *
 * Square:   +A for 0 < t < T/2, −A for T/2 < t < T.          b_n = 4A/(nπ) for odd n.
 * Triangle: odd, rising through 0 to A at T/4.                 b_n = 8A/(n²π²)·(−1)^((n−1)/2) for odd n.
 * Sawtooth: 2At/T for −T/2 < t < T/2.                          b_n = 2A(−1)^(n+1)/(nπ).
 */

export type FourierWave = 'square' | 'triangle' | 'sawtooth';

export const FOURIER_LIMITS = { maxHarmonics: 99, maxAmplitude: 1000 } as const;

export const WAVE_INFO: Record<FourierWave, { name: string; formula: string; power: string }> = {
  square: { name: 'Square wave', formula: 'b_n = 4A/(nπ) for odd n, 0 for even n', power: 'A²' },
  triangle: { name: 'Triangle wave', formula: 'b_n = (−1)^((n−1)/2) · 8A/(n²π²) for odd n, 0 for even n', power: 'A²/3' },
  sawtooth: { name: 'Sawtooth wave', formula: 'b_n = (−1)^(n+1) · 2A/(nπ) for every n', power: 'A²/3' },
};

export interface FourierInput {
  wave: FourierWave;
  amplitude: number;
  /** Highest harmonic included in the partial sum. */
  harmonics: number;
  /** Where to evaluate, as a fraction of the period (0 to 1). */
  at: number;
}

export interface FourierTerm {
  n: number;
  b: number;
}

export interface FourierResult {
  input: FourierInput;
  /** Non-zero terms up to the chosen harmonic. */
  terms: FourierTerm[];
  /** Partial sum and true value at the chosen point. */
  partial: number;
  exact: number;
  /** Share of the wave's average power carried by the included terms (0 to 1). */
  powerShare: number;
  /** Largest value of the partial sum over one period (shows the Gibbs overshoot). */
  peak: number;
  answer: string;
}

export function fourierCoefficient(wave: FourierWave, A: number, n: number): number {
  if (wave === 'square') return n % 2 ? (4 * A) / (n * Math.PI) : 0;
  if (wave === 'triangle') return n % 2 ? ((((n - 1) / 2) % 2 ? -1 : 1) * 8 * A) / (n * n * Math.PI * Math.PI) : 0;
  return ((n % 2 ? 1 : -1) * 2 * A) / (n * Math.PI);
}

/** The wave itself at a fraction x of the period. */
export function waveValue(wave: FourierWave, A: number, x: number): number {
  const u = ((x % 1) + 1) % 1;
  if (wave === 'square') return u === 0 || u === 0.5 ? 0 : u < 0.5 ? A : -A;
  if (wave === 'triangle') return u <= 0.25 ? 4 * A * u : u <= 0.75 ? A * (2 - 4 * u) : A * (4 * u - 4);
  const v = u >= 0.5 ? u - 1 : u; // −½ … ½
  return u === 0.5 ? 0 : 2 * A * v;
}

export function partialSum(wave: FourierWave, A: number, N: number, x: number): number {
  let s = 0;
  for (let n = 1; n <= N; n++) s += fourierCoefficient(wave, A, n) * Math.sin(2 * Math.PI * n * x);
  return s;
}

export function parseFourier(wave: FourierWave, ampText: string, nText: string, atText: string): { values?: FourierInput; error?: string } {
  const A = Number(ampText.trim());
  if (!ampText.trim() || !Number.isFinite(A) || A <= 0) return { error: 'The amplitude A must be a number more than 0.' };
  if (A > FOURIER_LIMITS.maxAmplitude) return { error: `Keep the amplitude at most ${FOURIER_LIMITS.maxAmplitude}.` };
  const N = Number(nText.trim());
  if (!Number.isInteger(N) || N < 1 || N > FOURIER_LIMITS.maxHarmonics) return { error: `Include harmonics up to a whole number from 1 to ${FOURIER_LIMITS.maxHarmonics}.` };
  const at = Number(atText.trim());
  if (!atText.trim() || !Number.isFinite(at) || at < 0 || at > 1) return { error: 'Give the point as a fraction of the period from 0 to 1, such as 0.25.' };
  return { values: { wave, amplitude: A, harmonics: N, at } };
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));

export function solveFourier(input: FourierInput): FourierResult {
  const { wave, amplitude: A, harmonics: N, at } = input;
  const terms: FourierTerm[] = [];
  for (let n = 1; n <= N; n++) {
    const b = fourierCoefficient(wave, A, n);
    if (b !== 0) terms.push({ n, b });
  }
  const partial = partialSum(wave, A, N, at);
  const exact = waveValue(wave, A, at);
  const total = wave === 'square' ? A * A : (A * A) / 3;
  const powerShare = Math.min(1, terms.reduce((s, t) => s + (t.b * t.b) / 2, 0) / total);
  let peak = -Infinity;
  for (let i = 0; i <= 2000; i++) peak = Math.max(peak, partialSum(wave, A, N, i / 2000));
  const answer = `With harmonics up to n = ${N}: value at t = ${s4(at)}T is ${s4(partial)} (the wave itself: ${s4(exact)}).`;
  return { input, terms, partial, exact, powerShare, peak, answer };
}

export const showFourier = s4;
