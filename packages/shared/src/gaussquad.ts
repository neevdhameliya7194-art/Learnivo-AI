/**
 * Gauss–Legendre quadrature on [a, b] with n = 1 to 5 points.
 *   ∫ f(x) dx from a to b ≈ (b − a)/2 · Σ wᵢ f(xᵢ),  xᵢ = (b − a)/2 · tᵢ + (a + b)/2
 * The nodes tᵢ are the roots of the Legendre polynomial Pₙ (found by Newton's method) and
 * wᵢ = 2 / ((1 − tᵢ²) Pₙ′(tᵢ)²). The rule is exact for every polynomial of degree ≤ 2n − 1.
 * It is compared with the Newton–Cotes rule that uses the same number of equally spaced points
 * (midpoint, trapezoidal, Simpson, Simpson's 3/8, Boole) and with a fine composite Gauss value.
 * f(x) is read with the safe expression parser in mathlab (no eval). Deterministic, no AI.
 */
import { evalExpr, parseExpr, type Expr } from './mathlab';

export const GAUSSQUAD_LIMITS = { maxPoints: 5, maxAbsLimit: 1000, refPanels: 400 } as const;

export interface GaussQuadInput {
  f: string;
  a: number;
  b: number;
  n: number;
}

export interface GaussQuadPoint {
  t: number;
  w: number;
  x: number;
  fx: number;
  /** wᵢ · f(xᵢ). */
  term: number;
}

export interface GaussQuadResult {
  input: GaussQuadInput;
  points: GaussQuadPoint[];
  /** Σ wᵢ f(xᵢ). */
  sum: number;
  value: number;
  /** 2n − 1. */
  degree: number;
  ncName: string;
  /** The Newton–Cotes value with n equally spaced points (the midpoint rule when n = 1). */
  nc: number;
  /** Composite 5-point Gauss on 400 panels (2000 values of f). */
  reference: number;
  error: number;
  ncError: number;
  lines: string[];
  answer: string;
}

/** Six decimal places, "−" for negatives. */
export const gqFix = (v: number) => {
  const s = (Math.round(v * 1e6) / 1e6).toFixed(6);
  return /^-0\.0+$/.test(s) ? s.slice(1) : s.replace('-', '−');
};

/** Four significant figures, "−" for negatives. */
const sig = (v: number) => {
  if (v === 0) return '0';
  return Number(v.toPrecision(4)).toString().replace('-', '−');
};

/** An error such as 8.39e−4, or 0. */
export const gqErr = (v: number) => (v === 0 ? '0' : v.toExponential(2).replace('-', '−').replace('e+0', '').replace(/e\+(\d+)/, 'e$1'));

/** Pₙ(t) and Pₙ′(t) by the three-term recurrence. */
function legendre(n: number, t: number): { p: number; dp: number } {
  let p0 = 1;
  let p1 = t;
  if (n === 0) return { p: 1, dp: 0 };
  for (let k = 2; k <= n; k++) {
    const p2 = ((2 * k - 1) * t * p1 - (k - 1) * p0) / k;
    p0 = p1;
    p1 = p2;
  }
  const dp = (n * (t * p1 - p0)) / (t * t - 1);
  return { p: p1, dp };
}

/** Nodes (ascending) and weights of the n-point Gauss–Legendre rule on [−1, 1]. */
export function gaussLegendre(n: number): { t: number[]; w: number[] } {
  const t: number[] = [];
  const w: number[] = [];
  for (let i = 1; i <= n; i++) {
    // Start near the i-th root (counted from +1), then polish with Newton's method.
    let x = Math.cos((Math.PI * (i - 0.25)) / (n + 0.5));
    for (let it = 0; it < 100; it++) {
      const { p, dp } = legendre(n, x);
      const dx = p / dp;
      x -= dx;
      if (Math.abs(dx) < 1e-16) break;
    }
    const { dp } = legendre(n, x);
    t.push(Math.abs(x) < 1e-15 ? 0 : x);
    w.push(2 / ((1 - x * x) * dp * dp));
  }
  // Ascending order, with the symmetric pairs made exactly symmetric.
  const order = t.map((v, k) => k).sort((p, q) => t[p]! - t[q]!);
  const ts = order.map((k) => t[k]!);
  const ws = order.map((k) => w[k]!);
  for (let k = 0; k < Math.floor(n / 2); k++) {
    const m = n - 1 - k;
    const tv = (ts[m]! - ts[k]!) / 2;
    ts[k] = -tv;
    ts[m] = tv;
    const wv = (ws[k]! + ws[m]!) / 2;
    ws[k] = wv;
    ws[m] = wv;
  }
  return { t: ts, w: ws };
}

const NC: Record<number, { name: string; weights: number[] }> = {
  1: { name: 'the midpoint rule', weights: [1] },
  2: { name: 'the trapezoidal rule', weights: [1 / 2, 1 / 2] },
  3: { name: 'Simpson’s 1/3 rule', weights: [1 / 6, 4 / 6, 1 / 6] },
  4: { name: 'Simpson’s 3/8 rule', weights: [1 / 8, 3 / 8, 3 / 8, 1 / 8] },
  5: { name: 'Boole’s rule', weights: [7 / 90, 32 / 90, 12 / 90, 32 / 90, 7 / 90] },
};

/** Composite n-point Gauss over `panels` equal panels. */
function compositeGauss(F: (x: number) => number, a: number, b: number, n: number, panels: number): number {
  const { t, w } = gaussLegendre(n);
  const h = (b - a) / panels;
  let s = 0;
  for (let p = 0; p < panels; p++) {
    const lo = a + p * h;
    for (let k = 0; k < n; k++) s += w[k]! * F(lo + (h / 2) * (t[k]! + 1));
  }
  return (h / 2) * s;
}

function readLimit(text: string, which: string): { v?: number; error?: string } {
  const t = text.trim();
  if (!t) return { error: `Type the ${which} limit, such as 0, 1 or pi/2.` };
  const p = parseExpr(t);
  if (!p.expr) return { error: `The ${which} limit is not a number: ${p.error}` };
  const v = evalExpr(p.expr, Number.NaN);
  if (!Number.isFinite(v)) return { error: `The ${which} limit must be a number (it cannot use x).` };
  if (Math.abs(v) > GAUSSQUAD_LIMITS.maxAbsLimit) return { error: `Keep the limits between −${GAUSSQUAD_LIMITS.maxAbsLimit} and ${GAUSSQUAD_LIMITS.maxAbsLimit}.` };
  return { v };
}

export function parseGaussQuad(fText: string, aText: string, bText: string, nText: string): { values?: GaussQuadInput; error?: string } {
  const p = parseExpr(fText);
  if (!p.expr) return { error: p.error };
  const a = readLimit(aText, 'lower');
  if (a.error) return { error: a.error };
  const b = readLimit(bText, 'upper');
  if (b.error) return { error: b.error };
  if (!(a.v! < b.v!)) return { error: 'The lower limit must be less than the upper limit.' };
  const n = Number(nText.trim());
  if (!nText.trim() || !Number.isInteger(n) || n < 1 || n > GAUSSQUAD_LIMITS.maxPoints) return { error: `Use 1 to ${GAUSSQUAD_LIMITS.maxPoints} Gauss points (a whole number).` };
  const f = p.expr as Expr;
  const F = (x: number) => evalExpr(f, x);
  const { t } = gaussLegendre(n);
  for (const tk of t) {
    const x = ((b.v! - a.v!) / 2) * tk + (a.v! + b.v!) / 2;
    if (!Number.isFinite(F(x))) return { error: `f(x) is not a finite number at the Gauss point x = ${sig(x)}. Pick limits where the function is defined.` };
  }
  // The reference value and the Newton–Cotes rule need f finite on the closed interval, ends included.
  const samples = 2000;
  for (let k = 0; k <= samples; k++) {
    const x = a.v! + ((b.v! - a.v!) * k) / samples;
    if (!Number.isFinite(F(x))) return { error: `f(x) is not a finite number at x = ${sig(x)}, so the integral cannot be checked. Pick limits where the function is defined and finite, ends included.` };
  }
  return { values: { f: fText.trim(), a: a.v!, b: b.v!, n } };
}

export function solveGaussQuad(input: GaussQuadInput): GaussQuadResult {
  const f = parseExpr(input.f).expr!;
  const { a, b, n } = input;
  const F = (x: number) => evalExpr(f, x);
  const half = (b - a) / 2;
  const mid = (a + b) / 2;
  const { t, w } = gaussLegendre(n);
  const points: GaussQuadPoint[] = t.map((tk, k) => {
    const x = half * tk + mid;
    const fx = F(x);
    return { t: tk, w: w[k]!, x, fx, term: w[k]! * fx };
  });
  const sum = points.reduce((s, q) => s + q.term, 0);
  const value = half * sum;
  const reference = compositeGauss(F, a, b, 5, GAUSSQUAD_LIMITS.refPanels);
  const rule = NC[n]!;
  let nc = 0;
  if (n === 1) nc = (b - a) * F(mid);
  else for (let k = 0; k < n; k++) nc += (b - a) * rule.weights[k]! * F(a + ((b - a) * k) / (n - 1));
  const error = Math.abs(value - reference);
  const ncError = Math.abs(nc - reference);
  const lines = [
    `Map [−1, 1] onto [${sig(a)}, ${sig(b)}]: x = (b − a)/2 · t + (a + b)/2 = ${sig(half)}·t ${mid < 0 ? '−' : '+'} ${sig(Math.abs(mid))}`,
    ...points.map((q, k) => `Point ${k + 1}: t = ${gqFix(q.t)}, w = ${gqFix(q.w)}, x = ${gqFix(q.x)}, f(x) = ${gqFix(q.fx)}, w·f(x) = ${gqFix(q.term)}`),
    `∫ ≈ (b − a)/2 · Σ w·f(x) = ${sig(half)} × ${gqFix(sum)} = ${gqFix(value)}`,
  ];
  const answer = `∫ f(x) dx from ${sig(a)} to ${sig(b)} ≈ ${gqFix(value)} by ${n}-point Gauss–Legendre quadrature (exact for polynomials up to degree ${2 * n - 1}); the reference value is ${gqFix(reference)}, an error of ${gqErr(error)}.`;
  return { input, points, sum, value, degree: 2 * n - 1, ncName: rule.name, nc, reference, error, ncError, lines, answer };
}
