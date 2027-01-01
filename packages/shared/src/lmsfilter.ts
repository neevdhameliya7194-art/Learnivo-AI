/**
 * LMS adaptive filter that learns an unknown FIR system from its input and output.
 *   desired d[n] = Σ h[k] x[n − k]  (the unknown system, no noise)
 *   y[n] = Σ w[k] x[n − k],   e[n] = d[n] − y[n],   w[k] ← w[k] + μ e[n] x[n − k]
 * The input list is repeated as often as needed; x before the start is 0; all weights start at 0.
 * One pass through the repeated input multiplies the weight error by the product of all
 * (I − μ x xᵀ). Its spectral radius decides exactly: below 1 the filter learns, above 1 it runs away.
 * The textbook rule for random inputs, 0 < μ < 2 ÷ (largest eigenvalue of R), is shown beside it.
 * Deterministic, no AI.
 */

export const LMS_LIMITS = { taps: 3, inputs: 12, steps: 60, value: 10 } as const;

export interface LmsFields {
  system: string;
  xs: string;
  mu: string;
  steps: string;
}

export interface LmsInput {
  system: number[];
  xs: number[];
  mu: number;
  steps: number;
}

export interface LmsStep {
  n: number;
  /** x[n], x[n − 1]… as many as there are taps. */
  window: number[];
  d: number;
  y: number;
  e: number;
  before: number[];
  after: number[];
  note: string;
}

export interface LmsResult {
  input: LmsInput;
  steps: LmsStep[];
  /** Largest eigenvalue of R, and the limit 2/λ for μ. */
  lambda: number;
  smallest: number;
  limit: number;
  /** What one pass through the input list does to the weight error in the long run. */
  pass: number;
  /** Largest weight error |h − w| at the end. */
  miss: number;
  state: 'found' | 'close' | 'learning' | 'diverging' | 'blind';
  answer: string;
}

export function showLms(v: number): string {
  if (Math.abs(v) < 5e-7) return '0';
  const r = Number(v.toPrecision(4));
  return String(Math.abs(r) < 1e-3 || Math.abs(r) >= 1e6 ? r.toExponential(1).replace('e+', 'e') : r).replaceAll('-', '−');
}

const numbers = (text: string) =>
  text
    .replace(/−/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean)
    .map((s) => (/^-?\d*\.?\d+$/.test(s) ? Number(s) : NaN));

export function parseLms(f: LmsFields): { values?: LmsInput; error?: string } {
  const system = numbers(f.system);
  if (system.length < 1 || system.length > LMS_LIMITS.taps || system.some((v) => !(Math.abs(v) <= LMS_LIMITS.value))) return { error: `The unknown system needs 1 to ${LMS_LIMITS.taps} numbers from −${LMS_LIMITS.value} to ${LMS_LIMITS.value}, such as 0.8 −0.4.` };
  const xs = numbers(f.xs);
  if (xs.length < 1 || xs.length > LMS_LIMITS.inputs || xs.some((v) => !(Math.abs(v) <= LMS_LIMITS.value))) return { error: `Type 1 to ${LMS_LIMITS.inputs} input samples from −${LMS_LIMITS.value} to ${LMS_LIMITS.value}.` };
  if (xs.every((v) => v === 0)) return { error: 'An input of only zeros teaches the filter nothing.' };
  const mu = /^\d*\.?\d+$/.test(f.mu.trim()) ? Number(f.mu) : NaN;
  if (!(mu > 0 && mu <= 5)) return { error: 'The step size μ must be above 0 and at most 5.' };
  const steps = /^\d+$/.test(f.steps.trim()) ? Number(f.steps) : NaN;
  if (!(steps >= 1 && steps <= LMS_LIMITS.steps)) return { error: `The number of steps must be a whole number from 1 to ${LMS_LIMITS.steps}.` };
  return { values: { system, xs, mu, steps } };
}

/** Eigenvalues of a small symmetric matrix by Jacobi rotations, in falling order. */
export function symmetricEigenvalues(m: number[][]): number[] {
  const a = m.map((r) => [...r]);
  const n = a.length;
  for (let sweep = 0; sweep < 60; sweep++) {
    for (let p = 0; p < n; p++) {
      for (let q = p + 1; q < n; q++) {
        if (Math.abs(a[p]![q]!) < 1e-15) continue;
        const th = 0.5 * Math.atan2(2 * a[p]![q]!, a[q]![q]! - a[p]![p]!);
        const [co, si] = [Math.cos(th), Math.sin(th)];
        for (let k = 0; k < n; k++) {
          const [u, v] = [a[k]![p]!, a[k]![q]!];
          a[k]![p] = co * u - si * v;
          a[k]![q] = si * u + co * v;
        }
        for (let k = 0; k < n; k++) {
          const [u, v] = [a[p]![k]!, a[q]![k]!];
          a[p]![k] = co * u - si * v;
          a[q]![k] = si * u + co * v;
        }
      }
    }
  }
  return a.map((r, i) => r[i]!).sort((x, y) => y - x);
}

/** Spectral radius by repeated squaring. */
function radius(m: number[][]): number {
  let a = m;
  let log = 0;
  const rounds = 24;
  for (let i = 0; i < rounds; i++) {
    a = a.map((row) => a.map((_, j) => row.reduce((s, v, k) => s + v * a[k]![j]!, 0)));
    const size = Math.max(...a.flat().map(Math.abs));
    if (size < 1e-300) return 0;
    a = a.map((row) => row.map((v) => v / size));
    log = 2 * log + Math.log(size);
  }
  return Math.exp(log / 2 ** rounds);
}

export function solveLms(input: LmsInput): LmsResult {
  const { system, xs, mu } = input;
  const s = showLms;
  const N = system.length;
  const L = xs.length;
  const x = (n: number) => (n < 0 ? 0 : xs[n % L]!);
  // The repeated input, long after the start.
  const corr = (k: number) => xs.reduce((a, v, n) => a + v * xs[(((n - k) % L) + L) % L]!, 0) / L;
  const eig = symmetricEigenvalues(system.map((_, i) => system.map((__, j) => corr(i - j))));
  const lambda = eig[0]!;
  const smallest = Math.max(0, eig.at(-1)!);
  const limit = 2 / lambda;
  // The product of (I − μ x xᵀ) over one pass, far from the start.
  let turn: number[][] = system.map((_, i) => system.map((__, j) => (i === j ? 1 : 0)));
  for (let n = N; n < N + L; n++) {
    const v = system.map((_, k) => x(n - k));
    turn = turn.map((row, i) => row.map((q, j) => q - mu * v[i]! * v.reduce((a, u, k) => a + u * turn[k]![j]!, 0)));
  }
  const pass = radius(turn);
  let w = system.map(() => 0);
  const steps: LmsStep[] = [];
  for (let n = 0; n < input.steps; n++) {
    const window = system.map((_, k) => x(n - k));
    const d = system.reduce((a, h, k) => a + h * window[k]!, 0);
    const y = w.reduce((a, v, k) => a + v * window[k]!, 0);
    const e = d - y;
    const before = w;
    w = w.map((v, k) => v + mu * e * window[k]!);
    steps.push({ n, window, d, y, e, before, after: w, note: `n = ${n}: the system gives d = ${s(d)}, the filter gives y = ${s(y)}, so e = ${s(e)}. ${Math.abs(e) < 5e-7 ? 'No error, no change.' : w.map((v, k) => `w${k} = ${s(before[k]!)} + ${s(mu)} × ${s(e)} × ${s(window[k]!)} = ${s(v)}`).join('; ') + '.'}` });
  }
  const miss = Math.max(...system.map((h, k) => Math.abs(h - w[k]!)));
  const size = Math.max(...system.map(Math.abs), 1e-9);
  const lastE = Math.max(...steps.slice(-Math.max(L, N)).map((q) => Math.abs(q.e)));
  const blind = smallest < 1e-9 * lambda;
  const state = pass > 1 + 1e-6 ? 'diverging' : miss < 0.001 * size ? 'found' : miss < 0.05 * size ? 'close' : blind && lastE < 0.01 * size ? 'blind' : 'learning';
  const ws = `(${w.map(s).join(', ')})`;
  const real = `(${system.map(s).join(', ')})`;
  const count = `${input.steps} step${input.steps === 1 ? '' : 's'}`;
  const answer = {
    found: `After ${count} the weights are ${ws}. The filter has found the unknown system ${real}.`,
    close: `After ${count} the weights are ${ws}, close to the unknown system ${real}.`,
    learning: `After ${count} the weights are ${ws}. The unknown system is ${real}, so the filter is still learning.`,
    diverging: `After ${count} the weights are ${ws}; the unknown system is ${real}. The step size μ = ${s(mu)} is too large: the filter runs away.`,
    blind: `After ${count} the weights are ${ws}. The error is almost zero, but the system is ${real}: this input cannot tell the two apart.`,
  }[state];
  return { input, steps, lambda, smallest, limit, pass, miss, state, answer };
}
