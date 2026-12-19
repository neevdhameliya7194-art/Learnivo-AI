/**
 * Double integrals over a region between two curves, in either order:
 *   dy dx: x from a to b (numbers), y from g1(x) to g2(x)  (vertical strips)
 *   dx dy: y from c to d (numbers), x from h1(y) to h2(y)  (horizontal strips)
 * The inner integral is taken along each strip, then the strip values are integrated over the outer
 * variable. Both integrals use 5-point Gauss–Legendre on 32 panels after the change of variable
 * t = 3s² − 2s³, which crowds points towards the ends so square-root edges (circles) stay accurate.
 * Also gives the area, the centroid and the average value of f. Deterministic, no AI.
 */
import { evalExpr, parseExpr, type Expr } from './mathlab';

export const DOUBLEINT_LIMITS = { maxAbs: 100, panels: 32, strips: 6 } as const;

export type DoubleIntOrder = 'dydx' | 'dxdy';

export interface DoubleIntInput {
  f: string;
  order: DoubleIntOrder;
  /** Outer limits (numbers). */
  lo: number;
  hi: number;
  /** Inner limits, functions of the outer variable. */
  inLo: string;
  inHi: string;
}

export interface DoubleIntStrip {
  /** Value of the outer variable at the strip. */
  t: number;
  from: number;
  to: number;
  /** The inner integral along the strip. */
  inner: number;
}

export interface DoubleIntResult {
  input: DoubleIntInput;
  value: number;
  area: number;
  /** Centroid of the region. */
  cx: number;
  cy: number;
  average: number;
  strips: DoubleIntStrip[];
  /** Boundary points for the drawing: the lower/left curve and the upper/right curve, in (x, y). */
  lower: [number, number][];
  upper: [number, number][];
  answer: string;
}

/** Four significant figures, "−" for negatives. */
export function fmtDoubleInt(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  const s = Number(v.toPrecision(4)).toString();
  return s.replace('-', '−');
}

const GX = [0, -0.5384693101056831, 0.5384693101056831, -0.906179845938664, 0.906179845938664];
const GW = [0.5688888888888889, 0.4786286704993665, 0.4786286704993665, 0.2369268850561891, 0.2369268850561891];

/** Nodes and weights on [lo, hi] after t = lo + (hi − lo)(3s² − 2s³). */
function rule(lo: number, hi: number): { t: number[]; w: number[] } {
  const P = DOUBLEINT_LIMITS.panels;
  const t: number[] = [];
  const w: number[] = [];
  for (let p = 0; p < P; p++) {
    for (let g = 0; g < 5; g++) {
      const s = (p + (GX[g]! + 1) / 2) / P;
      t.push(lo + (hi - lo) * (3 * s * s - 2 * s * s * s));
      w.push(((GW[g]! / 2 / P) * (hi - lo)) * 6 * s * (1 - s));
    }
  }
  return { t, w };
}

const nameOf = (order: DoubleIntOrder) => (order === 'dydx' ? { outer: 'x', inner: 'y', lo: 'lower', hi: 'upper' } : { outer: 'y', inner: 'x', lo: 'lower', hi: 'upper' });

function readNumber(text: string, what: string): { v?: number; error?: string } {
  const t = text.trim();
  if (!t) return { error: `Type the ${what}, such as 0, 1 or pi/2.` };
  const p = parseExpr(t);
  if (!p.expr) return { error: `The ${what} is not a number: ${p.error}` };
  const v = evalExpr(p.expr, Number.NaN);
  if (!Number.isFinite(v)) return { error: `The ${what} must be a number (it cannot use x or y).` };
  if (Math.abs(v) > DOUBLEINT_LIMITS.maxAbs) return { error: `Keep the limits between −${DOUBLEINT_LIMITS.maxAbs} and ${DOUBLEINT_LIMITS.maxAbs}.` };
  return { v };
}

/** An inner limit: a function of the outer variable only. */
function readCurve(text: string, order: DoubleIntOrder, which: 'lo' | 'hi'): { expr?: Expr; error?: string } {
  const n = nameOf(order);
  const label = `${which === 'lo' ? n.lo : n.hi} limit of ${n.inner}`;
  if (!text.trim()) return { error: `Type the ${label} as a function of ${n.outer}, such as 0 or ${n.outer}^2.` };
  const p = parseExpr(text, true);
  if (!p.expr) return { error: `The ${label}: ${p.error}` };
  // It may use only the outer variable.
  const probe = order === 'dydx' ? evalExpr(p.expr, 0.37, Number.NaN) : evalExpr(p.expr, Number.NaN, 0.37);
  const probe2 = order === 'dydx' ? evalExpr(p.expr, 0.61, Number.NaN) : evalExpr(p.expr, Number.NaN, 0.61);
  if (Number.isNaN(probe) && Number.isNaN(probe2)) {
    const usesInner = order === 'dydx' ? Number.isFinite(evalExpr(p.expr, 0.37, 0.5)) : Number.isFinite(evalExpr(p.expr, 0.5, 0.37));
    if (usesInner) return { error: `The ${label} can use only ${n.outer}, not ${n.inner}.` };
  }
  return { expr: p.expr };
}

/** Evaluates a curve of the outer variable t. */
const curveAt = (e: Expr, order: DoubleIntOrder, t: number) => (order === 'dydx' ? evalExpr(e, t, 0) : evalExpr(e, 0, t));

export function parseDoubleInt(fText: string, order: DoubleIntOrder, loText: string, hiText: string, inLoText: string, inHiText: string): { values?: DoubleIntInput; error?: string } {
  const n = nameOf(order);
  if (!fText.trim()) return { error: 'Write f(x, y), for example x*y or 1 for the area.' };
  const pf = parseExpr(fText, true);
  if (!pf.expr) return { error: `f(x, y): ${pf.error}` };
  const lo = readNumber(loText, `lower limit of ${n.outer}`);
  if (lo.error) return { error: lo.error };
  const hi = readNumber(hiText, `upper limit of ${n.outer}`);
  if (hi.error) return { error: hi.error };
  if (!(lo.v! < hi.v!)) return { error: `The lower limit of ${n.outer} must be less than the upper limit.` };
  const g1 = readCurve(inLoText, order, 'lo');
  if (g1.error) return { error: g1.error };
  const g2 = readCurve(inHiText, order, 'hi');
  if (g2.error) return { error: g2.error };
  const { t } = rule(lo.v!, hi.v!);
  for (const x of [lo.v!, ...t, hi.v!]) {
    const a = curveAt(g1.expr!, order, x);
    const b = curveAt(g2.expr!, order, x);
    if (!Number.isFinite(a) || !Number.isFinite(b)) return { error: `The limits of ${n.inner} are not finite numbers at ${n.outer} = ${fmtDoubleInt(x)}. Keep ${n.outer} where both curves are defined.` };
    if (Math.abs(a) > 1000 || Math.abs(b) > 1000) return { error: `The limits of ${n.inner} go beyond ±1000 at ${n.outer} = ${fmtDoubleInt(x)}.` };
    if (a > b + 1e-9) return { error: `At ${n.outer} = ${fmtDoubleInt(x)} the lower limit of ${n.inner} (${fmtDoubleInt(a)}) is greater than the upper limit (${fmtDoubleInt(b)}). The lower curve must not cross the upper one in this range.` };
  }
  return { values: { f: fText.trim(), order, lo: lo.v!, hi: hi.v!, inLo: inLoText.trim(), inHi: inHiText.trim() } };
}

export function solveDoubleInt(input: DoubleIntInput): DoubleIntResult {
  const { order, lo, hi } = input;
  const f = parseExpr(input.f, true).expr!;
  const g1 = parseExpr(input.inLo, true).expr!;
  const g2 = parseExpr(input.inHi, true).expr!;
  const n = nameOf(order);
  /** f at (outer t, inner u). */
  const fAt = (t: number, u: number) => (order === 'dydx' ? evalExpr(f, t, u) : evalExpr(f, u, t));
  const xyOf = (t: number, u: number): [number, number] => (order === 'dydx' ? [t, u] : [u, t]);
  const innerAll = (t: number) => {
    const a = curveAt(g1, order, t);
    const b = curveAt(g2, order, t);
    const r = rule(a, b);
    let F = 0;
    let A = 0;
    let X = 0;
    let Y = 0;
    for (let i = 0; i < r.t.length; i++) {
      const u = r.t[i]!;
      const w = r.w[i]!;
      const [x, y] = xyOf(t, u);
      F += w * fAt(t, u);
      A += w;
      X += w * x;
      Y += w * y;
    }
    return { a, b, F, A, X, Y };
  };
  const outer = rule(lo, hi);
  let value = 0;
  let area = 0;
  let mx = 0;
  let my = 0;
  for (let i = 0; i < outer.t.length; i++) {
    const s = innerAll(outer.t[i]!);
    const w = outer.w[i]!;
    value += w * s.F;
    area += w * s.A;
    mx += w * s.X;
    my += w * s.Y;
  }
  const S = DOUBLEINT_LIMITS.strips;
  const strips: DoubleIntStrip[] = Array.from({ length: S }, (_, i) => {
    const t = lo + ((i + 0.5) * (hi - lo)) / S;
    const s = innerAll(t);
    return { t, from: s.a, to: s.b, inner: s.F };
  });
  const M = 60;
  const lower: [number, number][] = [];
  const upper: [number, number][] = [];
  for (let i = 0; i <= M; i++) {
    const t = lo + ((hi - lo) * i) / M;
    lower.push(xyOf(t, curveAt(g1, order, t)));
    upper.push(xyOf(t, curveAt(g2, order, t)));
  }
  const cx = area > 1e-12 ? mx / area : Number.NaN;
  const cy = area > 1e-12 ? my / area : Number.NaN;
  const average = area > 1e-12 ? value / area : Number.NaN;
  const answer =
    area > 1e-12
      ? `∬ f dA = ${fmtDoubleInt(value)} (order d${n.inner} d${n.outer}). The region has area ${fmtDoubleInt(area)} and centroid (${fmtDoubleInt(cx)}, ${fmtDoubleInt(cy)}); the average value of f over it is ${fmtDoubleInt(average)}.`
      : `∬ f dA = 0: the two ${n.inner} limits are equal everywhere, so the region has no area.`;
  return { input, value, area, cx, cy, average, strips, lower, upper, answer };
}
