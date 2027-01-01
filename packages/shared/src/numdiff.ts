/**
 * Numerical differentiation by finite differences, and why the step size matters:
 *   forward  (f(x + h) − f(x)) / h            error ≈ (h/2)·f''  (first order)
 *   backward (f(x) − f(x − h)) / h            error ≈ (h/2)·f''  (first order)
 *   central  (f(x + h) − f(x − h)) / (2h)     error ≈ (h²/6)·f''' (second order)
 *   second   (f(x + h) − 2f(x) + f(x − h)) / h²
 * Halving h divides a first-order error by about 2 and a second-order error by about 4, until
 * round-off (about ε/h, with ε ≈ 2.2 × 10^−16) takes over for very small h. The sweep over
 * h = 10^−1 … 10^−12 shows the V shape. Floating-point round-off in the last digits can differ a
 * little between JavaScript engines. Deterministic, no AI.
 */

export interface NumDiffFn {
  id: string;
  label: string;
  f: (x: number) => number;
  d1: (x: number) => number;
  d2: (x: number) => number;
  d1Label: string;
  /** True if x is in the domain. */
  ok: (x: number) => boolean;
  domain: string;
}

export const NUMDIFF_FUNCTIONS: NumDiffFn[] = [
  { id: 'sin', label: 'sin x', f: Math.sin, d1: Math.cos, d2: (x) => -Math.sin(x), d1Label: 'cos x', ok: () => true, domain: 'every x' },
  { id: 'exp', label: 'eˣ', f: Math.exp, d1: Math.exp, d2: Math.exp, d1Label: 'eˣ', ok: (x) => x <= 50, domain: 'x ≤ 50' },
  { id: 'ln', label: 'ln x', f: Math.log, d1: (x) => 1 / x, d2: (x) => -1 / (x * x), d1Label: '1/x', ok: (x) => x > 0, domain: 'x > 0' },
  { id: 'cube', label: 'x³', f: (x) => x * x * x, d1: (x) => 3 * x * x, d2: (x) => 6 * x, d1Label: '3x²', ok: (x) => Math.abs(x) <= 1000, domain: '−1000 ≤ x ≤ 1000' },
  { id: 'sqrt', label: '√x', f: Math.sqrt, d1: (x) => 0.5 / Math.sqrt(x), d2: (x) => -0.25 / (x * Math.sqrt(x)), d1Label: '1/(2√x)', ok: (x) => x > 0, domain: 'x > 0' },
  { id: 'recip', label: '1/x', f: (x) => 1 / x, d1: (x) => -1 / (x * x), d2: (x) => 2 / (x * x * x), d1Label: '−1/x²', ok: (x) => x !== 0, domain: 'x ≠ 0' },
];

export interface NumDiffInput {
  fn: string;
  x: number;
  h: number;
}

export interface NumDiffEstimate {
  name: 'forward' | 'backward' | 'central';
  value: number;
  error: number;
  /** Same formula with h/2. */
  halfError: number;
  /** error / halfError: about 2 for first order, 4 for second order. */
  ratio: number;
}

export interface NumDiffSweepRow {
  h: number;
  forward: number;
  central: number;
}

export interface NumDiffResult {
  input: NumDiffInput;
  label: string;
  exact: number;
  exact2: number;
  estimates: NumDiffEstimate[];
  second: number;
  secondError: number;
  sweep: NumDiffSweepRow[];
  bestForward: NumDiffSweepRow;
  bestCentral: NumDiffSweepRow;
  /** Where the sweep is most accurate, in words. */
  sweepNote: string;
  answer: string;
}

/** 4 significant figures, "−" for negatives, × 10^k for very large or small values. */
export function numDiffShow(v: number, digits = 4): string {
  if (v === 0) return '0';
  if (!Number.isFinite(v)) return v > 0 ? '∞' : '−∞';
  const a = Math.abs(v);
  let s: string;
  if (a >= 1e5 || a < 1e-3) {
    const [m, e] = v.toExponential(digits - 1).split('e');
    s = `${String(Number(m))} × 10^${Number(e)}`;
  } else s = String(Number(v.toPrecision(digits)));
  return s.replace(/-/g, '−');
}

const NUM = /^[+-]?(\d+\.?\d*|\.\d+)(e[+-]?\d+)?$/i;

export function parseNumDiff(fn: string, xText: string, hText: string): { values?: NumDiffInput; error?: string } {
  const F = NUMDIFF_FUNCTIONS.find((g) => g.id === fn);
  if (!F) return { error: 'Choose one of the functions.' };
  const xs = xText.trim().replace(/−/g, '-').replace(/\s+/g, '');
  if (!NUM.test(xs)) return { error: 'Type the point x as a number, such as 1 or 0.5.' };
  const x = Number(xs);
  if (!F.ok(x)) return { error: `${F.label} is used here only for ${F.domain}.` };
  const hs = hText.trim().replace(/−/g, '-').replace(/\s+/g, '');
  if (!NUM.test(hs)) return { error: 'Type the step h as a number, such as 0.1 or 1e-4.' };
  const h = Number(hs);
  if (!(h >= 1e-12 && h <= 1)) return { error: 'Use a step h from 10^−12 to 1.' };
  if (!F.ok(x - h) || !F.ok(x + h) || ((fn === 'ln' || fn === 'sqrt' || fn === 'recip') && (x - h) * x <= 0)) return { error: `x − h and x + h must stay where ${F.label} is defined (${F.domain}): use a smaller h.` };
  return { values: { fn, x, h } };
}

export function solveNumDiff(input: NumDiffInput): NumDiffResult {
  const F = NUMDIFF_FUNCTIONS.find((g) => g.id === input.fn)!;
  const { x, h } = input;
  const f = F.f;
  const exact = F.d1(x);
  const exact2 = F.d2(x);
  const fwd = (s: number) => (f(x + s) - f(x)) / s;
  const bwd = (s: number) => (f(x) - f(x - s)) / s;
  const cen = (s: number) => (f(x + s) - f(x - s)) / (2 * s);
  const est = (name: NumDiffEstimate['name'], g: (s: number) => number): NumDiffEstimate => {
    const value = g(h);
    const error = Math.abs(value - exact);
    const halfError = Math.abs(g(h / 2) - exact);
    return { name, value, error, halfError, ratio: halfError === 0 ? Infinity : error / halfError };
  };
  const estimates = [est('forward', fwd), est('backward', bwd), est('central', cen)];
  const second = (f(x + h) - 2 * f(x) + f(x - h)) / (h * h);
  const secondError = Math.abs(second - exact2);
  const sweep: NumDiffSweepRow[] = [];
  for (let k = 1; k <= 12; k++) {
    const s = 10 ** -k;
    if (!F.ok(x - s) || !F.ok(x + s) || ((input.fn === 'ln' || input.fn === 'sqrt' || input.fn === 'recip') && (x - s) * x <= 0)) continue;
    sweep.push({ h: s, forward: Math.abs(fwd(s) - exact), central: Math.abs(cen(s) - exact) });
  }
  const best = (key: 'forward' | 'central') => sweep.reduce((a, b) => (b[key] < a[key] ? b : a));
  const bestForward = best('forward');
  const bestCentral = best('central');
  const [F0, , C0] = estimates;
  const answer = `f′(${numDiffShow(x)}) = ${F.d1Label} = ${numDiffShow(exact, 8)}. With h = ${numDiffShow(h)}, the central difference gives ${numDiffShow(C0!.value, 8)} (error ${numDiffShow(C0!.error)}) and the forward difference ${numDiffShow(F0!.value, 8)} (error ${numDiffShow(F0!.error)}).`;
  const pw = (v: number) => `10^${String(Math.round(Math.log10(v))).replace('-', '−')}`;
  const sweepNote = `Over h = 10^−1 to 10^−12 the forward difference is most accurate at h = ${pw(bestForward.h)} (error ${numDiffShow(bestForward.forward)}) and the central difference at h = ${pw(bestCentral.h)} (error ${numDiffShow(bestCentral.central)}). Smaller steps lose more to round-off than they gain.`;
  return { input, label: F.label, exact, exact2, estimates, second, secondError, sweep, bestForward, bestCentral, sweepNote, answer };
}
