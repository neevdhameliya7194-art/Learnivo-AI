/**
 * Solids of revolution for a polynomial f on [a, b]. The region between the curve and the x-axis is
 * turned once round either axis:
 * - about the x-axis by discs: V = π ∫ f(x)² dx;
 * - about the y-axis by cylindrical shells (needs a ≥ 0): V = 2π ∫ x |f(x)| dx.
 * Both volumes and the area ∫ |f| dx are exact (the polynomial is integrated term by term, split at the
 * roots of f inside [a, b]). The arc length ∫ √(1 + f′²) dx and the curved surface (2π ∫ |f| √(1 + f′²) dx
 * about the x-axis, 2π ∫ x √(1 + f′²) dx about the y-axis) are found by Simpson's rule with
 * 1000 strips per piece. Pappus's theorem V = 2π d̄ A is shown as a check. Deterministic, no AI.
 */
import { contRvPoly, parseContRvPoly } from './contrv';
import { mvtRoots } from './mvt';

export const REVOLVE_LIMITS = { maxEnd: 10, maxCoef: 100, strips: 1000, plotPoints: 121 } as const;

export type RevolveAxis = 'x' | 'y';

export interface RevolveInput {
  /** Coefficients of f(x), lowest power first, up to x⁴. */
  coeffs: number[];
  a: number;
  b: number;
  axis: RevolveAxis;
}

export interface RevolveResult {
  input: RevolveInput;
  /** Roots of f strictly inside (a, b), where the region crosses the x-axis. */
  roots: number[];
  /** The polynomial integrated for the volume: f² (discs) or x·f (shells), lowest power first. */
  integrand: number[];
  /** Volume ÷ π. */
  vOverPi: number;
  volume: number;
  /** Area of the region between the curve and the x-axis, ∫ |f| dx. */
  area: number;
  /** Distance of the region's centroid from the axis of revolution (Pappus). */
  centroidDist: number;
  arcLength: number;
  surface: number;
  plot: { xs: number[]; ys: number[]; ymax: number };
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
const SUP = ['', '', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹'];

/** A polynomial (lowest power first) as text, e.g. "x⁴ − 8x³ + 16x²", powers up to 9. */
export function showRevolvePoly(coeffs: number[]): string {
  const parts: string[] = [];
  for (let i = coeffs.length - 1; i >= 0; i--) {
    const c = coeffs[i]!;
    if (Math.abs(c) < 1e-12) continue;
    const mag = Math.abs(c);
    const body = i === 0 ? s4(mag) : `${Math.abs(mag - 1) < 1e-12 ? '' : s4(mag)}x${SUP[i]}`;
    parts.push(parts.length ? `${c < 0 ? '−' : '+'} ${body}` : `${c < 0 ? '−' : ''}${body}`);
  }
  return parts.length ? parts.join(' ') : '0';
}

const mul = (p: number[], q: number[]) => {
  const out = new Array<number>(p.length + q.length - 1).fill(0);
  p.forEach((x, i) => q.forEach((y, j) => (out[i + j]! += x * y)));
  return out;
};
const deriv = (p: number[]) => (p.length <= 1 ? [0] : p.slice(1).map((c, i) => c * (i + 1)));
/** ∫ p dx from lo to hi, exactly. */
const integ = (p: number[], lo: number, hi: number) => p.reduce((s, c, i) => s + (c * (hi ** (i + 1) - lo ** (i + 1))) / (i + 1), 0);
/** Composite Simpson's rule with n (even) strips. */
const simpson = (g: (x: number) => number, lo: number, hi: number, n: number) => {
  const h = (hi - lo) / n;
  let s = g(lo) + g(hi);
  for (let i = 1; i < n; i++) s += (i % 2 ? 4 : 2) * g(lo + i * h);
  return (s * h) / 3;
};

export function parseRevolve(poly: string, aText: string, bText: string, axis: RevolveAxis): { values?: RevolveInput; error?: string } {
  if (!poly.trim()) return { error: 'Enter f(x), such as 4x − x^2.' };
  const p = parseContRvPoly(poly);
  if (!p.coeffs) return { error: p.error };
  if (p.coeffs.some((c) => Math.abs(c) > REVOLVE_LIMITS.maxCoef)) return { error: `Keep each coefficient between −${REVOLVE_LIMITS.maxCoef} and ${REVOLVE_LIMITS.maxCoef}.` };
  if (p.coeffs.every((c) => c === 0)) return { error: 'f(x) is 0 everywhere, so there is no region to turn.' };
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
  if (Math.abs(a) > REVOLVE_LIMITS.maxEnd || Math.abs(b) > REVOLVE_LIMITS.maxEnd) return { error: `Keep a and b between −${REVOLVE_LIMITS.maxEnd} and ${REVOLVE_LIMITS.maxEnd}.` };
  if (!(b > a)) return { error: 'b must be greater than a.' };
  if (axis === 'y' && a < 0) return { error: 'For the y-axis keep a ≥ 0, so the region lies on one side of the axis.' };
  return { values: { coeffs: p.coeffs, a, b, axis } };
}

export function solveRevolve(input: RevolveInput): RevolveResult {
  const { a, b, axis } = input;
  const f = input.coeffs.length ? [...input.coeffs] : [0];
  while (f.length > 1 && f[f.length - 1] === 0) f.pop();
  const fd = deriv(f);
  const roots = mvtRoots(f, a, b);
  const pts = [a, ...roots, b];
  const pieces = pts.slice(1).map((hi, i) => [pts[i]!, hi] as const);
  /** ∫ |p| over [a, b] where p has the same sign changes as f (p = f or x·f with x ≥ 0). */
  const absInteg = (p: number[]) => pieces.reduce((s, [lo, hi]) => s + Math.abs(integ(p, lo, hi)), 0);

  const area = absInteg(f);
  const f2 = mul(f, f);
  const xf = mul([0, 1], f);
  const integrand = axis === 'x' ? f2 : xf;
  const vOverPi = axis === 'x' ? integ(f2, a, b) : 2 * absInteg(xf);
  const volume = Math.PI * vOverPi;
  // Pappus: V = 2π d̄ A, with d̄ = ∫ f²/2 dx ÷ A (x-axis) or ∫ x|f| dx ÷ A (y-axis).
  const centroidDist = axis === 'x' ? integ(f2, a, b) / 2 / area : absInteg(xf) / area;

  const slope = (x: number) => Math.sqrt(1 + contRvPoly(fd, x) ** 2);
  const n = REVOLVE_LIMITS.strips;
  const arcLength = pieces.reduce((s, [lo, hi]) => s + simpson(slope, lo, hi, n), 0);
  const surfInt = pieces.reduce((s, [lo, hi]) => s + simpson((x) => (axis === 'x' ? Math.abs(contRvPoly(f, x)) : x) * slope(x), lo, hi, n), 0);
  const surface = 2 * Math.PI * surfInt;

  const xs = Array.from({ length: REVOLVE_LIMITS.plotPoints }, (_, i) => a + ((b - a) * i) / (REVOLVE_LIMITS.plotPoints - 1));
  const ys = xs.map((x) => contRvPoly(f, x));
  const ymax = Math.max(...ys.map(Math.abs), 1e-9);

  const A = s4(a);
  const B = s4(b);
  const fText = showRevolvePoly(f);
  const lines = [`f(x) = ${fText}, turned about the ${axis}-axis from x = ${A} to x = ${B}.`];
  if (axis === 'x') {
    lines.push(`Disc method: a slice at x is a disc of radius |f(x)|, so V = π ∫ f(x)² dx with f(x)² = ${showRevolvePoly(f2)}.`);
    lines.push(`∫ f(x)² dx from ${A} to ${B} = ${s4(vOverPi)}, so V = ${s4(vOverPi)}π = ${s4(volume)}.`);
  } else {
    lines.push(`Shell method: the strip at x makes a shell of radius x and height |f(x)|, so V = 2π ∫ x |f(x)| dx with x·f(x) = ${showRevolvePoly(xf)}.`);
    lines.push(`∫ x |f(x)| dx from ${A} to ${B} = ${s4(vOverPi / 2)}, so V = 2π × ${s4(vOverPi / 2)} = ${s4(vOverPi)}π = ${s4(volume)}.`);
  }
  const rootText = roots.map(s4).join(' and ');
  lines.push(
    roots.length
      ? `f changes sign at x = ${rootText}, so the area is added piece by piece: A = ∫ |f(x)| dx = ${s4(area)}.`
      : `Area of the region A = ∫ |f(x)| dx = ${s4(area)}.`,
  );
  lines.push(`Pappus: the centroid of the region is ${s4(centroidDist)} from the ${axis}-axis, and 2π × ${s4(centroidDist)} × ${s4(area)} = ${s4(volume)}, the same volume.`);
  lines.push(`Arc length L = ∫ √(1 + f′(x)²) dx = ${s4(arcLength)}, with f′(x) = ${showRevolvePoly(fd)} (Simpson’s rule, ${n} strips per piece).`);
  lines.push(
    axis === 'x'
      ? `Curved surface S = 2π ∫ |f(x)| √(1 + f′(x)²) dx = ${s4(surface)} (the flat end discs are not included).`
      : `Curved surface S = 2π ∫ x √(1 + f′(x)²) dx = ${s4(surface)} (only the surface swept by the curve).`,
  );
  const answer = `About the ${axis}-axis by ${axis === 'x' ? 'discs' : 'shells'}: V = ${s4(vOverPi)}π = ${s4(volume)} cubic units; curved surface S = ${s4(surface)} square units; arc length L = ${s4(arcLength)}.`;
  return { input: { coeffs: input.coeffs, a, b, axis }, roots, integrand, vOverPi, volume, area, centroidDist, arcLength, surface, plot: { xs, ys, ymax }, lines, answer };
}
