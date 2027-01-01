/**
 * Curvature and the circle of curvature of a plane curve x(t), y(t):
 *   κ = (x′y″ − y′x″) ÷ (x′² + y′²)^(3/2),  ρ = 1/|κ|
 *   centre = (x − y′·S, y + x′·S) with S = (x′² + y′²) ÷ (x′y″ − y′x″)
 * For y = f(x) this is the usual ρ = (1 + y′²)^(3/2) ÷ |y″|. Deterministic, no AI.
 */

export type CurveKind = 'poly' | 'ellipse' | 'catenary' | 'cycloid';

export interface CurvatureInput {
  kind: CurveKind;
  /** Polynomial coefficients, highest power first; a and b of an ellipse; c or a otherwise. */
  p: number[];
  /** x for a polynomial or catenary; the angle in degrees otherwise. */
  at: number;
}

export interface CurvePoint {
  x: number;
  y: number;
}

export interface CurvatureResult {
  input: CurvatureInput;
  name: string;
  point: CurvePoint;
  d: { x1: number; y1: number; x2: number; y2: number };
  /** dy/dx, or null for a vertical tangent. */
  slope: number | null;
  speed2: number;
  cross: number;
  kappa: number;
  /** null where the curve does not bend at that point. */
  rho: number | null;
  centre: CurvePoint | null;
  bends: 'left' | 'right' | 'straight';
  answer: string;
}

export const CURVE_INFO: Record<CurveKind, { label: string; p: string; at: string; atName: string }> = {
  poly: { label: 'y = polynomial', p: 'Coefficients, highest power first', at: 'x', atName: 'x' },
  ellipse: { label: 'Ellipse', p: 'Half-axes a and b', at: 'Angle t, degrees', atName: 't' },
  catenary: { label: 'Catenary', p: 'c in y = c cosh(x/c)', at: 'x', atName: 'x' },
  cycloid: { label: 'Cycloid', p: 'Radius a of the rolling circle', at: 'Angle t, degrees', atName: 't' },
};

export const CURVATURE_EXAMPLES: { label: string; kind: CurveKind; p: string; at: string }[] = [
  { label: 'Parabola y = x²', kind: 'poly', p: '1 0 0', at: '0.5' },
  { label: 'Ellipse, end of long axis', kind: 'ellipse', p: '5 3', at: '0' },
  { label: 'Cubic, inflection', kind: 'poly', p: '1 0 -3 0', at: '0' },
  { label: 'Cycloid, top', kind: 'cycloid', p: '1', at: '180' },
  { label: 'Catenary', kind: 'catenary', p: '2', at: '2' },
];

export function fmtCurv(v: number): string {
  if (Math.abs(v) < 1e-10) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseCurvature(kind: CurveKind, pText: string, atText: string): { values?: CurvatureInput; error?: string } {
  const num = (s: string) => (/^[-−]?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s.replace('−', '-')) : NaN);
  const p = pText.trim().split(/[\s,]+/).filter(Boolean).map(num);
  const at = num(atText.trim());
  if (!p.length || p.some((v) => !Number.isFinite(v))) return { error: 'Type numbers separated by spaces, such as 1 0 -3 0.' };
  if (kind === 'poly') {
    if (p.length < 3 || p.length > 6) return { error: 'Give 3 to 6 coefficients: 1 0 0 means x². A straight line has no curvature.' };
    if (p.some((v) => Math.abs(v) > 100)) return { error: 'Keep the coefficients between −100 and 100.' };
    if (p.slice(0, -2).every((v) => v === 0)) return { error: 'That is a straight line, so its curvature is 0 everywhere.' };
    if (!(Math.abs(at) <= 20)) return { error: 'x is a number from −20 to 20.' };
  } else {
    const need = kind === 'ellipse' ? 2 : 1;
    if (p.length !== need) return { error: need === 2 ? 'An ellipse needs two numbers, a and b.' : 'Give one number here.' };
    if (p.some((v) => v < 0.1 || v > 100)) return { error: 'Sizes are numbers from 0.1 to 100.' };
    if (kind === 'ellipse' && Math.max(...p) > 20 * Math.min(...p)) return { error: 'Keep one half-axis within 20 times the other.' };
    if (kind === 'catenary') {
      if (!(Math.abs(at) <= 5 * p[0]!)) return { error: `x is a number from −${fmtCurv(5 * p[0]!)} to ${fmtCurv(5 * p[0]!)} here.` };
    } else if (!(Math.abs(at) <= 720)) return { error: 'The angle is a number of degrees from −720 to 720.' };
    if (kind === 'cycloid' && at % 360 === 0) return { error: 'The cycloid has a sharp point at t = 0, 360, …, so it has no circle of curvature there.' };
  }
  return { values: { kind, p, at } };
}

/** The curve and its first two derivatives. The parameter is x, or an angle in radians. */
export function curveAt(kind: CurveKind, p: readonly number[], t: number): CurvePoint & { x1: number; y1: number; x2: number; y2: number } {
  if (kind === 'ellipse') {
    const [a, b] = [p[0]!, p[1]!];
    return { x: a * Math.cos(t), y: b * Math.sin(t), x1: -a * Math.sin(t), y1: b * Math.cos(t), x2: -a * Math.cos(t), y2: -b * Math.sin(t) };
  }
  if (kind === 'cycloid') {
    const a = p[0]!;
    return { x: a * (t - Math.sin(t)), y: a * (1 - Math.cos(t)), x1: a * (1 - Math.cos(t)), y1: a * Math.sin(t), x2: a * Math.sin(t), y2: a * Math.cos(t) };
  }
  if (kind === 'catenary') {
    const c = p[0]!;
    return { x: t, y: c * Math.cosh(t / c), x1: 1, y1: Math.sinh(t / c), x2: 0, y2: Math.cosh(t / c) / c };
  }
  // Horner's rule carrying the value, the slope and half the second derivative.
  let [y, d1, d2] = [0, 0, 0];
  for (const c of p) {
    d2 = d2 * t + d1;
    d1 = d1 * t + y;
    y = y * t + c;
  }
  return { x: t, y, x1: 1, y1: d1, x2: 0, y2: 2 * d2 };
}

export function curveName(kind: CurveKind, p: readonly number[]): string {
  const f = fmtCurv;
  if (kind === 'ellipse') return `x = ${f(p[0]!)} cos t, y = ${f(p[1]!)} sin t`;
  if (kind === 'cycloid') return p[0] === 1 ? 'x = t − sin t, y = 1 − cos t' : `x = ${f(p[0]!)}(t − sin t), y = ${f(p[0]!)}(1 − cos t)`;
  if (kind === 'catenary') return `y = ${f(p[0]!)} cosh(x/${f(p[0]!)})`;
  const sup = ['', '', '²', '³', '⁴', '⁵'];
  let out = '';
  p.forEach((c, i) => {
    const pow = p.length - 1 - i;
    if (c === 0) return;
    const size = Math.abs(c) === 1 && pow > 0 ? '' : f(Math.abs(c));
    out += `${out ? (c < 0 ? ' − ' : ' + ') : c < 0 ? '−' : ''}${size}${pow > 0 ? 'x' : ''}${sup[pow]}`;
  });
  return `y = ${out}`;
}

/** The parameter used by curveAt: degrees become radians. */
export function curveParam(input: CurvatureInput): number {
  return input.kind === 'ellipse' || input.kind === 'cycloid' ? (input.at * Math.PI) / 180 : input.at;
}

export function solveCurvature(input: CurvatureInput): CurvatureResult {
  const { kind, p } = input;
  const q = curveAt(kind, p, curveParam(input));
  const clean = (v: number) => (Math.abs(v) < 1e-12 ? 0 : v);
  const d = { x1: clean(q.x1), y1: clean(q.y1), x2: clean(q.x2), y2: clean(q.y2) };
  const point = { x: clean(q.x), y: clean(q.y) };
  const speed2 = d.x1 ** 2 + d.y1 ** 2;
  const cross = clean(d.x1 * d.y2 - d.y1 * d.x2);
  const kappa = cross / speed2 ** 1.5;
  const rho = cross === 0 ? null : 1 / Math.abs(kappa);
  const s = speed2 / cross;
  const centre = cross === 0 ? null : { x: clean(point.x - d.y1 * s), y: clean(point.y + d.x1 * s) };
  const f = fmtCurv;
  const where = `(${f(point.x)}, ${f(point.y)})`;
  const answer = centre
    ? `At ${where} the radius of curvature is ${f(rho!)}, and the circle’s centre is (${f(centre.x)}, ${f(centre.y)}).`
    : `At ${where} the curvature is 0: the curve is momentarily straight, so there is no circle.`;
  return { input, name: curveName(kind, p), point, d, slope: d.x1 === 0 ? null : d.y1 / d.x1, speed2, cross, kappa, rho, centre, bends: cross === 0 ? 'straight' : cross > 0 ? 'left' : 'right', answer };
}
