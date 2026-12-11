/**
 * Taylor and Maclaurin polynomials of eˣ, sin x, cos x, ln(1 + x) and 1/(1 − x) about a centre a:
 * every derivative at a, the coefficients f⁽ᵏ⁾(a)/k!, the polynomial, its value at x against the true
 * value, the Lagrange remainder bound, the radius of convergence and points to draw both curves.
 * Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const TAYLOR_LIMITS = { maxOrder: 12, maxAbs: 10, plotPoints: 120 } as const;

export type TaylorFn = 'exp' | 'sin' | 'cos' | 'ln' | 'geom';

export const TAYLOR_FUNCTIONS: { id: TaylorFn; name: string }[] = [
  { id: 'exp', name: 'eˣ' },
  { id: 'sin', name: 'sin x' },
  { id: 'cos', name: 'cos x' },
  { id: 'ln', name: 'ln(1 + x)' },
  { id: 'geom', name: '1/(1 − x)' },
];

export interface TaylorInput {
  fn: TaylorFn;
  a: number;
  n: number;
  x: number;
}

export interface TaylorTerm {
  k: number;
  /** f⁽ᵏ⁾(a). */
  derivative: number;
  /** f⁽ᵏ⁾(a)/k!. */
  coefficient: number;
  /** coefficient × (x − a)ᵏ. */
  term: number;
  /** P_k(x), the sum of the terms up to this one. */
  partial: number;
}

export interface TaylorResult {
  input: TaylorInput;
  name: string;
  terms: TaylorTerm[];
  polynomial: string;
  approx: number;
  exact: number;
  error: number;
  bound: number;
  boundText: string;
  /** Radius of convergence of the full series about a (Infinity for eˣ, sin x and cos x). */
  radius: number;
  convergence: string;
  plot: { xs: number[]; f: number[]; p: number[]; lo: number; hi: number; ylo: number; yhi: number };
  answer: string;
}

const toNum = (t: string) => {
  const s = t.trim().replace(/[−–]/g, '-');
  return s === '' ? NaN : Number(s);
};

export function parseTaylor(fn: TaylorFn, aText: string, nText: string, xText: string): { values?: TaylorInput; error?: string } {
  const a = toNum(aText);
  if (!Number.isFinite(a)) return { error: 'Type the centre a as a number, such as 0.' };
  if (Math.abs(a) > TAYLOR_LIMITS.maxAbs) return { error: 'Keep the centre a between −10 and 10.' };
  const n = toNum(nText);
  if (!Number.isInteger(n) || n < 0 || n > TAYLOR_LIMITS.maxOrder) return { error: `The order n must be a whole number from 0 to ${TAYLOR_LIMITS.maxOrder}.` };
  const x = toNum(xText);
  if (!Number.isFinite(x)) return { error: 'Type the point x as a number, such as 0.5.' };
  if (Math.abs(x) > TAYLOR_LIMITS.maxAbs) return { error: 'Keep x between −10 and 10.' };
  if (fn === 'ln' && a <= -1) return { error: 'ln(1 + x) is only defined for x > −1, so the centre a must be more than −1.' };
  if (fn === 'ln' && x <= -1) return { error: 'ln(1 + x) is only defined for x > −1, so x must be more than −1.' };
  if (fn === 'geom' && a >= 1) return { error: 'This lab uses 1/(1 − x) only for x < 1, so the centre a must be less than 1.' };
  if (fn === 'geom' && x >= 1) return { error: 'This lab uses 1/(1 − x) only for x < 1, so x must be less than 1.' };
  return { values: { fn, a, n, x } };
}

export function taylorValue(fn: TaylorFn, x: number): number {
  switch (fn) {
    case 'exp':
      return Math.exp(x);
    case 'sin':
      return Math.sin(x);
    case 'cos':
      return Math.cos(x);
    case 'ln':
      return Math.log1p(x);
    case 'geom':
      return 1 / (1 - x);
  }
}

const factorial = (k: number) => {
  let f = 1;
  for (let i = 2; i <= k; i++) f *= i;
  return f;
};

/** The k-th derivative of f at a, from its closed form. */
export function taylorDerivative(fn: TaylorFn, a: number, k: number): number {
  let v: number;
  switch (fn) {
    case 'exp':
      v = Math.exp(a);
      break;
    case 'sin':
      v = Math.sin(a + (k * Math.PI) / 2);
      break;
    case 'cos':
      v = Math.cos(a + (k * Math.PI) / 2);
      break;
    case 'ln':
      v = k === 0 ? Math.log1p(a) : ((k % 2 === 1 ? 1 : -1) * factorial(k - 1)) / (1 + a) ** k;
      break;
    case 'geom':
      v = factorial(k) / (1 - a) ** (k + 1);
      break;
  }
  return Math.abs(v) < 1e-12 ? 0 : v;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (k: number) => String(k).split('').map((d) => SUP[Number(d)]).join('');
const sub = (k: number) => String(k).split('').map((d) => '₀₁₂₃₄₅₆₇₈₉'[Number(d)]).join('');

/** "(x − 1)", "(x + 2)" or "x" when a = 0, raised to the power k. */
function power(a: number, k: number): string {
  const base = a === 0 ? 'x' : `(x ${a > 0 ? '−' : '+'} ${sig4(Math.abs(a))})`;
  return k === 1 ? base : `${base}${sup(k)}`;
}

function polyText(terms: TaylorTerm[], a: number): string {
  let s = '';
  for (const t of terms) {
    if (t.coefficient === 0) continue;
    const mag = Math.abs(t.coefficient);
    const body = t.k === 0 ? sig4(mag) : `${mag === 1 ? '' : sig4(mag)}${power(a, t.k)}`;
    s += s === '' ? `${t.coefficient < 0 ? '−' : ''}${body}` : ` ${t.coefficient < 0 ? '−' : '+'} ${body}`;
  }
  return s === '' ? '0' : s;
}

export function solveTaylor(input: TaylorInput): TaylorResult {
  const { fn, a, n, x } = input;
  const name = TAYLOR_FUNCTIONS.find((f) => f.id === fn)!.name;
  const h = x - a;
  const terms: TaylorTerm[] = [];
  let partial = 0;
  for (let k = 0; k <= n; k++) {
    const derivative = taylorDerivative(fn, a, k);
    const coefficient = derivative / factorial(k);
    const term = coefficient * h ** k;
    partial += term;
    terms.push({ k, derivative, coefficient, term, partial });
  }
  const approx = partial;
  const exact = taylorValue(fn, x);
  const error = Math.abs(exact - approx);
  const hn = Math.abs(h) ** (n + 1);
  const lo = Math.min(a, x);
  const hi = Math.max(a, x);
  let bound: number;
  let boundText: string;
  switch (fn) {
    case 'exp':
      bound = (Math.exp(hi) * hn) / factorial(n + 1);
      boundText = `|f⁽ⁿ⁺¹⁾(t)| = eᵗ ≤ e^${sig4(hi)} between a and x, so |R| ≤ e^${sig4(hi)}·|x − a|^${n + 1}/${n + 1}!`;
      break;
    case 'sin':
    case 'cos':
      bound = hn / factorial(n + 1);
      boundText = `every derivative of ${name} is at most 1 in size, so |R| ≤ |x − a|^${n + 1}/${n + 1}!`;
      break;
    case 'ln':
      bound = hn / ((n + 1) * (1 + lo) ** (n + 1));
      boundText = `|f⁽ⁿ⁺¹⁾(t)| = ${n}!/(1 + t)^${n + 1} is largest at t = ${sig4(lo)}, so |R| ≤ |x − a|^${n + 1}/(${n + 1}·(1 + ${sig4(lo)})^${n + 1})`;
      break;
    case 'geom':
      bound = hn / (1 - hi) ** (n + 2);
      boundText = `|f⁽ⁿ⁺¹⁾(t)| = ${n + 1}!/(1 − t)^${n + 2} is largest at t = ${sig4(hi)}, so |R| ≤ |x − a|^${n + 1}/(1 − ${sig4(hi)})^${n + 2}`;
      break;
  }
  const radius = fn === 'ln' ? 1 + a : fn === 'geom' ? 1 - a : Infinity;
  const dist = Math.abs(h);
  const convergence = !Number.isFinite(radius)
    ? `The series for ${name} converges for every x, so with enough terms P gets as close to f as you like.`
    : dist < radius - 1e-12
      ? `The series about a = ${sig4(a)} converges for |x − a| < ${sig4(radius)}; here |x − a| = ${sig4(dist)}, inside, so more terms help.`
      : dist > radius + 1e-12
        ? `The series about a = ${sig4(a)} converges only for |x − a| < ${sig4(radius)}; here |x − a| = ${sig4(dist)}, outside, so more terms make it worse.`
        : `Here |x − a| = ${sig4(dist)} is exactly the radius of convergence, the edge of the interval, where the terms shrink very slowly or not at all.`;

  // Points for the picture: the window holds a and x with a margin, and stays clear of a singularity.
  const half = Math.max(1, Math.abs(h) * 0.75 + 0.75);
  const mid = (a + x) / 2;
  let plo = mid - half;
  let phi = mid + half;
  if (fn === 'ln') plo = Math.max(plo, -1 + 0.4 * (lo + 1));
  if (fn === 'geom') phi = Math.min(phi, 1 - 0.4 * (1 - hi));
  const xs: number[] = [];
  const f: number[] = [];
  const p: number[] = [];
  for (let i = 0; i <= TAYLOR_LIMITS.plotPoints; i++) {
    const t = plo + ((phi - plo) * i) / TAYLOR_LIMITS.plotPoints;
    xs.push(t);
    f.push(taylorValue(fn, t));
    p.push(terms.reduce((s, c) => s + c.coefficient * (t - a) ** c.k, 0));
  }
  const ys = [...f, approx, exact].filter(Number.isFinite);
  let ylo = Math.min(...ys);
  let yhi = Math.max(...ys);
  const pad = Math.max(0.25, (yhi - ylo) * 0.12);
  ylo -= pad;
  yhi += pad;

  const answer = `P${sub(n)}(${sig4(x)}) = ${sig4(approx)} for ${name} about a = ${sig4(a)}. The true value is ${sig4(exact)}, so the error is ${sig4(error)}; the Lagrange bound is ${sig4(bound)}.`;
  return { input, name, terms, polynomial: polyText(terms, a), approx, exact, error, bound, boundText, radius, convergence, plot: { xs, f, p, lo: plo, hi: phi, ylo, yhi }, answer };
}
