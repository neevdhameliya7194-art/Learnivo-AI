/**
 * Mean value theorems for a polynomial f on [a, b]. A polynomial is continuous on [a, b] and
 * differentiable on (a, b), so Lagrange's theorem always gives at least one c in (a, b) with
 * f′(c) = (f(b) − f(a))/(b − a); when f(a) = f(b) this is Rolle's theorem, f′(c) = 0. Every such c
 * is found exactly as a root of f′(x) − slope, by splitting [a, b] at the turning points of that
 * polynomial and bisecting each monotone piece. Deterministic, no AI.
 */
import { contRvPoly, parseContRvPoly, showContRvPoly } from './contrv';

export const MVT_LIMITS = { maxEnd: 20, maxCoef: 1000, plotPoints: 121 } as const;

export interface MvtInput {
  /** Coefficients of f(x), lowest power first (index = power), up to x⁴. */
  coeffs: number[];
  a: number;
  b: number;
}

export interface MvtResult {
  input: MvtInput;
  fa: number;
  fb: number;
  /** (f(b) − f(a))/(b − a), the slope of the chord. */
  slope: number;
  /** f(a) = f(b), so this is Rolle's theorem. */
  rolle: boolean;
  /** f is a straight line: every c in (a, b) works. */
  every: boolean;
  /** Every c in (a, b) with f′(c) = slope, in increasing order (empty when every is true). */
  cs: number[];
  /** Coefficients of f′. */
  deriv: number[];
  plot: { xs: number[]; ys: number[]; lo: number; hi: number; ylo: number; yhi: number };
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
const trim = (p: number[]) => {
  const q = [...p];
  while (q.length > 1 && Math.abs(q[q.length - 1]!) < 1e-12) q.pop();
  return q;
};
const derivative = (p: number[]) => (p.length <= 1 ? [0] : p.slice(1).map((c, i) => c * (i + 1)));

/** The polynomial in the variable c instead of x, e.g. "3c² − 4". */
export function showMvtPoly(coeffs: number[], v = 'x'): string {
  return showContRvPoly(trim(coeffs)).replace(/x/g, v);
}

/** Roots of p strictly inside (lo, hi), ascending. p must not be the zero polynomial. */
export function mvtRoots(p: number[], lo: number, hi: number): number[] {
  const q = trim(p);
  if (q.length === 1) return [];
  if (q.length === 2) {
    const x = -q[0]! / q[1]! + 0; // + 0 turns −0 into 0
    return x > lo && x < hi ? [x] : [];
  }
  const val = (x: number) => contRvPoly(q, x);
  const scale = (x: number) => q.reduce((s, c, i) => s + Math.abs(c) * Math.abs(x) ** i, 0) || 1;
  const nearZero = (x: number) => Math.abs(val(x)) <= 1e-9 * scale(x);
  const crit = mvtRoots(derivative(q), lo, hi);
  const pts = [lo, ...crit, hi];
  const out: number[] = [];
  for (const x of crit) if (nearZero(x)) out.push(x);
  for (let i = 0; i + 1 < pts.length; i++) {
    let l = pts[i]!;
    let h = pts[i + 1]!;
    if (nearZero(l) || nearZero(h)) continue;
    let fl = val(l);
    if (fl * val(h) >= 0) continue;
    for (let k = 0; k < 200 && h - l > 1e-13 * Math.max(1, Math.abs(l)); k++) {
      const m = (l + h) / 2;
      const fm = val(m);
      if (fm === 0) {
        l = h = m;
        break;
      }
      if (fl * fm < 0) h = m;
      else {
        l = m;
        fl = fm;
      }
    }
    out.push((l + h) / 2);
  }
  out.sort((x, y) => x - y);
  return out.filter((x, i) => i === 0 || x - out[i - 1]! > 1e-9);
}

export function parseMvt(poly: string, aText: string, bText: string): { values?: MvtInput; error?: string } {
  if (!poly.trim()) return { error: 'Enter f(x), such as x^3 − 6x^2 + 11x − 6.' };
  const p = parseContRvPoly(poly);
  if (!p.coeffs) return { error: p.error };
  if (p.coeffs.some((c) => Math.abs(c) > MVT_LIMITS.maxCoef)) return { error: `Keep each coefficient between −${MVT_LIMITS.maxCoef} and ${MVT_LIMITS.maxCoef}.` };
  const nums: number[] = [];
  for (const [text, what] of [
    [aText, 'a, the start of the interval'],
    [bText, 'b, the end of the interval'],
  ] as const) {
    const v = Number(text.trim().replace(/[−–]/g, '-'));
    if (!text.trim() || !Number.isFinite(v)) return { error: `Enter ${what}, as a number.` };
    nums.push(v);
  }
  const [a, b] = nums as [number, number];
  if (Math.abs(a) > MVT_LIMITS.maxEnd || Math.abs(b) > MVT_LIMITS.maxEnd) return { error: `Keep a and b between −${MVT_LIMITS.maxEnd} and ${MVT_LIMITS.maxEnd}.` };
  if (!(b > a)) return { error: 'b must be greater than a.' };
  return { values: { coeffs: p.coeffs, a, b } };
}

export function solveMvt(input: MvtInput): MvtResult {
  const { a, b } = input;
  const coeffs = trim(input.coeffs);
  const fa = contRvPoly(coeffs, a);
  const fb = contRvPoly(coeffs, b);
  const slope = (fb - fa) / (b - a);
  const rolle = Math.abs(fb - fa) <= 1e-9 * Math.max(1, Math.abs(fa), Math.abs(fb));
  const deriv = derivative(coeffs);
  const g = [...deriv];
  g[0] = g[0]! - (rolle ? 0 : slope);
  const every = coeffs.length <= 2;
  const cs = every ? [] : mvtRoots(g, a, b);

  const w = b - a;
  const lo = a - 0.15 * w;
  const hi = b + 0.15 * w;
  const xs = Array.from({ length: MVT_LIMITS.plotPoints }, (_, i) => lo + ((hi - lo) * i) / (MVT_LIMITS.plotPoints - 1));
  const ys = xs.map((x) => contRvPoly(coeffs, x));
  let ylo = Math.min(...ys);
  let yhi = Math.max(...ys);
  if (yhi - ylo < 1e-9) {
    ylo -= 1;
    yhi += 1;
  }
  const padY = 0.08 * (yhi - ylo);
  ylo -= padY;
  yhi += padY;

  const A = s4(a);
  const B = s4(b);
  const lines = [`f(x) = ${showMvtPoly(coeffs)}, so f′(x) = ${showMvtPoly(deriv)}.`, `f(a) = f(${A}) = ${s4(fa)} and f(b) = f(${B}) = ${s4(fb)}.`];
  const cv = cs.map(s4);
  const cList = `c = ${cv.length > 1 ? `${cv.slice(0, -1).join(', ')} and ${cv[cv.length - 1]}` : (cv[0] ?? '')}`;
  let answer: string;
  if (every) {
    lines.push(`f is a straight line with slope ${s4(slope)}, so f′(c) = ${s4(slope)} for every c.`);
    answer = `f is a straight line, so every c in (${A}, ${B}) works: f′(c) = ${s4(slope)} everywhere.`;
  } else if (rolle) {
    lines.push(`f(a) = f(b), so Rolle’s theorem applies: look for f′(c) = 0.`);
    lines.push(`Solve ${showMvtPoly(g, 'c')} = 0 for c in (${A}, ${B}).`);
    lines.push(`${cList} ${cs.length === 1 ? 'lies' : 'lie'} in (${A}, ${B}): the tangent there is horizontal.`);
    answer = `Rolle’s theorem: f(${A}) = f(${B}) = ${s4(fa)}, so f′(c) = 0 at ${cList}.`;
  } else {
    lines.push(`Slope of the chord = (f(b) − f(a))/(b − a) = (${s4(fb)} − ${s4(fa).startsWith('−') ? `(${s4(fa)})` : s4(fa)})/(${B} − ${a < 0 ? `(${A})` : A}) = ${s4(slope)}.`);
    lines.push(`Solve f′(c) = ${s4(slope)}: ${showMvtPoly(g, 'c')} = 0 for c in (${A}, ${B}).`);
    lines.push(`${cList} ${cs.length === 1 ? 'lies' : 'lie'} in (${A}, ${B}): the tangent there is parallel to the chord.`);
    answer = `Lagrange’s mean value theorem: the chord slope is ${s4(slope)}, and f′(c) = ${s4(slope)} at ${cList}.`;
  }
  return { input: { coeffs: input.coeffs, a, b }, fa, fb, slope, rolle, every, cs, deriv, plot: { xs, ys, lo, hi, ylo, yhi }, lines, answer };
}
