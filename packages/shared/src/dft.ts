/**
 * The discrete Fourier transform: the N-point DFT and inverse DFT with every term, the twiddle
 * factors, and the radix-2 decimation-in-time FFT with its butterflies stage by stage.
 * Deterministic, no AI. Complex numbers are written a + bj, as in most engineering books.
 */

export const DFT_LIMITS = { maxPoints: 16, termsShownUpTo: 8 } as const;

export interface Complex {
  re: number;
  im: number;
}

const tidy = (v: number) => (Math.abs(v) < 1e-9 ? 0 : Number(v.toPrecision(4)));
const neg = (v: number) => String(v).replace('-', '−');

/** 2 − 2j, 4, −j, 0.7071 + 0.7071j. */
export function showComplex(z: Complex): string {
  const re = tidy(z.re);
  const im = tidy(z.im);
  if (im === 0) return neg(re);
  const imAbs = Math.abs(im) === 1 ? 'j' : `${Math.abs(im)}j`;
  if (re === 0) return `${im < 0 ? '−' : ''}${imAbs}`;
  return `${neg(re)} ${im < 0 ? '−' : '+'} ${imAbs}`;
}

const add = (a: Complex, b: Complex): Complex => ({ re: a.re + b.re, im: a.im + b.im });
const sub = (a: Complex, b: Complex): Complex => ({ re: a.re - b.re, im: a.im - b.im });
const mul = (a: Complex, b: Complex): Complex => ({ re: a.re * b.re - a.im * b.im, im: a.re * b.im + a.im * b.re });
const clean = (z: Complex): Complex => ({ re: tidy(z.re), im: tidy(z.im) });

/** W_N^k = e^(−j2πk/N), with exact zeros. */
export function twiddle(N: number, k: number, inverse = false): Complex {
  const a = ((inverse ? 2 : -2) * Math.PI * (k % N)) / N;
  return clean({ re: Math.cos(a), im: Math.sin(a) });
}

export const magnitude = (z: Complex) => tidy(Math.hypot(z.re, z.im));
/** Phase in degrees, from −180 (exclusive) to 180; 0 for a zero value. */
export const phaseDeg = (z: Complex) => (magnitude(z) === 0 ? 0 : tidy((Math.atan2(tidy(z.im), tidy(z.re)) * 180) / Math.PI));

export interface DftResult {
  N: number;
  /** The input after padding with zeros to N points. */
  input: Complex[];
  output: Complex[];
  /** Twiddle factors W_N^0 … W_N^(N−1). */
  twiddles: Complex[];
  /** One line per output, with every term when N ≤ 8. */
  steps: string[];
  notes: string[];
}

/**
 * The N-point DFT X[k] = Σ x[n]·W_N^(kn), or with `inverse` the IDFT x[n] = (1/N) Σ X[k]·W_N^(−kn).
 * A shorter input is padded with zeros. Real inputs only are typed; outputs are complex.
 */
export function dft(values: readonly Complex[], N: number, inverse = false): DftResult | { error: string } {
  if (!Number.isInteger(N) || N < 2 || N > DFT_LIMITS.maxPoints) return { error: `N must be a whole number from 2 to ${DFT_LIMITS.maxPoints}.` };
  if (values.length > N) return { error: `There are ${values.length} samples, more than N = ${N}. Use a larger N.` };
  const input = [...values, ...Array.from({ length: N - values.length }, () => ({ re: 0, im: 0 }))];
  const twiddles = Array.from({ length: N }, (_, k) => twiddle(N, k, inverse));
  const [X, x, n] = inverse ? ['x', 'X', 'k'] : ['X', 'x', 'n'];
  const output: Complex[] = [];
  const steps: string[] = [];
  for (let k = 0; k < N; k++) {
    let sum: Complex = { re: 0, im: 0 };
    const terms: string[] = [];
    for (let i = 0; i < N; i++) {
      const w = twiddles[(k * i) % N]!;
      sum = add(sum, mul(input[i]!, w));
      if (input[i]!.re !== 0 || input[i]!.im !== 0) terms.push(`(${showComplex(input[i]!)})(${showComplex(w)})`);
    }
    const value = clean(inverse ? { re: sum.re / N, im: sum.im / N } : sum);
    output.push(value);
    steps.push(
      N <= DFT_LIMITS.termsShownUpTo
        ? `${X}[${k}] = ${inverse ? `(1/${N})[` : ''}${terms.length ? terms.join(' + ') : '0'}${inverse ? ']' : ''} = ${showComplex(value)}`
        : `${X}[${k}] = ${showComplex(value)}`,
    );
  }
  const notes: string[] = [];
  if (values.length < N) notes.push(`${x}[${n}] has ${values.length} values, so ${N - values.length} zero${N - values.length === 1 ? ' was' : 's were'} added to make ${N} points.`);
  if (!inverse && values.every((v) => v.im === 0) && N > 2)
    notes.push(`The input is real, so X[N − k] is the complex conjugate of X[k]: for example X[${N - 1}] = ${showComplex(output[N - 1]!)} and X[1] = ${showComplex(output[1]!)}.`);
  if (N > DFT_LIMITS.termsShownUpTo) notes.push(`With N = ${N} the terms are not written out; each output still uses every input.`);
  return { N, input, output, twiddles, steps, notes };
}

export interface Butterfly {
  /** Positions in the stage's array. */
  top: number;
  bottom: number;
  /** Twiddle exponent r in W_N^r. */
  r: number;
  text: string;
}
export interface FftStage {
  stage: number;
  /** Values after this stage. */
  values: Complex[];
  butterflies: Butterfly[];
}
export interface FftResult {
  N: number;
  /** Input positions in bit-reversed order. */
  order: number[];
  /** The input rearranged into bit-reversed order. */
  start: Complex[];
  stages: FftStage[];
  output: Complex[];
  /** Complex multiplications: (N/2)·log2 N for the FFT against N² for the direct DFT. */
  multiplications: { fft: number; direct: number };
}

/** Radix-2 decimation-in-time FFT for N = 2, 4, 8 or 16. */
export function fft(values: readonly Complex[], N: number): FftResult | { error: string } {
  if (![2, 4, 8, 16].includes(N)) return { error: 'The radix-2 FFT needs N to be 2, 4, 8 or 16.' };
  if (values.length > N) return { error: `There are ${values.length} samples, more than N = ${N}. Use a larger N.` };
  const input = [...values, ...Array.from({ length: N - values.length }, () => ({ re: 0, im: 0 }))];
  const bits = Math.log2(N);
  const rev = (i: number) => parseInt(i.toString(2).padStart(bits, '0').split('').reverse().join(''), 2);
  const order = Array.from({ length: N }, (_, i) => rev(i));
  let a = order.map((i) => input[i]!);
  const start = a.map(clean);
  const stages: FftStage[] = [];
  for (let s = 1; s <= bits; s++) {
    const span = 1 << s;
    const half = span / 2;
    const next = [...a];
    const butterflies: Butterfly[] = [];
    for (let base = 0; base < N; base += span) {
      for (let j = 0; j < half; j++) {
        const r = (j * N) / span;
        const w = twiddle(N, r);
        const t = mul(w, a[base + j + half]!);
        next[base + j] = add(a[base + j]!, t);
        next[base + j + half] = sub(a[base + j]!, t);
        butterflies.push({
          top: base + j,
          bottom: base + j + half,
          r,
          text: `${showComplex(a[base + j]!)} ± W${N}^${r}·(${showComplex(a[base + j + half]!)}) = ${showComplex(next[base + j]!)}, ${showComplex(next[base + j + half]!)}`,
        });
      }
    }
    a = next;
    stages.push({ stage: s, values: a.map(clean), butterflies });
  }
  return { N, order, start, stages, output: a.map(clean), multiplications: { fft: (N / 2) * bits, direct: N * N } };
}

export const realSamples = (xs: readonly number[]): Complex[] => xs.map((re) => ({ re, im: 0 }));
