/**
 * Polynomial interpolation through given points, in exact fractions: Lagrange's formula term by
 * term, Newton's divided-difference table and form, the expanded polynomial, and the value at a
 * chosen x. Deterministic, no AI.
 */
import { parseQ, q, showQ, type Q } from './mathlab';

export const INTERP_LIMITS = { minPoints: 2, maxPoints: 7 } as const;

const add = (a: Q, b: Q) => q(a.n * b.d + b.n * a.d, a.d * b.d);
const sub = (a: Q, b: Q) => q(a.n * b.d - b.n * a.d, a.d * b.d);
const mul = (a: Q, b: Q) => q(a.n * b.n, a.d * b.d);
const div = (a: Q, b: Q) => q(a.n * b.d, a.d * b.n);
const eq = (a: Q, b: Q) => a.n === b.n && a.d === b.d;
const toNumber = (a: Q) => Number(a.n) / Number(a.d);
/** A fraction, with its decimal value when it is not a whole number. */
export function showQDecimal(a: Q): string {
  if (a.d === 1n) return String(a.n);
  const dec = String(Math.round(toNumber(a) * 1e6) / 1e6);
  return `${showQ(a)} ≈ ${dec}`;
}
const paren = (a: Q) => (a.n < 0n ? `(${showQ(a)})` : showQ(a));

export interface InterpPoint {
  x: Q;
  y: Q;
}

/** One point per line as "x, y", or a list like "(1, 1), (2, 8), (3, 27)". */
export function parseInterpPoints(text: string): { points?: InterpPoint[]; error?: string } {
  const clean = text.trim();
  if (!clean) return { error: 'Type the points, one per line, like 1, 1.' };
  const groups = clean.includes('(') ? [...clean.matchAll(/\(([^()]*)\)/g)].map((m) => m[1]!) : clean.split(/[\n;]+/);
  const points: InterpPoint[] = [];
  for (const g of groups.map((x) => x.trim()).filter(Boolean)) {
    const parts = g.split(/[\s,]+/).filter(Boolean);
    if (parts.length !== 2) return { error: `"${g.slice(0, 16)}" is not a point. Write each point as x, y.` };
    const [x, y] = [parseQ(parts[0]!), parseQ(parts[1]!)];
    if (!x || !y) return { error: `"${g.slice(0, 16)}" has something that is not a number. Use numbers like 2, -1.5 or 3/4.` };
    if (points.some((p) => eq(p.x, x))) return { error: `x = ${showQ(x)} is given twice. Each x can have only one y.` };
    points.push({ x, y });
  }
  if (points.length < INTERP_LIMITS.minPoints) return { error: 'Give at least 2 points.' };
  if (points.length > INTERP_LIMITS.maxPoints) return { error: `Use at most ${INTERP_LIMITS.maxPoints} points.` };
  return { points };
}

export interface LagrangeTerm {
  /** L_i(x) written out with the numbers in. */
  working: string;
  basis: Q;
  contribution: Q;
}
export interface InterpResult {
  points: InterpPoint[];
  x: Q;
  degree: number;
  /** Divided-difference table: columns[k][i] = f[x_i, …, x_{i+k}]. */
  columns: Q[][];
  /** Top entries of each column: the coefficients of Newton's form. */
  newtonCoefficients: Q[];
  newtonForm: string;
  /** Coefficients of the expanded polynomial, constant term first. */
  coefficients: Q[];
  polynomial: string;
  lagrange: LagrangeTerm[];
  value: Q;
  valueText: string;
  /** Step size when the x values are equally spaced, else null. */
  spacing: Q | null;
  notes: string[];
}

function showPoly(c: Q[]): string {
  const parts: string[] = [];
  for (let k = c.length - 1; k >= 0; k--) {
    const v = c[k]!;
    if (v.n === 0n) continue;
    const mag = showQ(v.n < 0n ? q(-v.n, v.d) : v);
    const coef = k > 0 && mag === '1' ? '' : v.d === 1n ? mag : `(${mag})`;
    const power = k === 0 ? '' : k === 1 ? 'x' : `x^${k}`;
    parts.push(parts.length ? ` ${v.n < 0n ? '−' : '+'} ${coef}${power}` : `${v.n < 0n ? '−' : ''}${coef}${power}`);
  }
  return parts.join('') || '0';
}

export function interpolate(points: InterpPoint[], x: Q): InterpResult {
  const n = points.length;
  // Newton's divided differences.
  const columns: Q[][] = [points.map((p) => p.y)];
  for (let k = 1; k < n; k++) {
    const prev = columns[k - 1]!;
    columns.push(Array.from({ length: n - k }, (_, i) => div(sub(prev[i + 1]!, prev[i]!), sub(points[i + k]!.x, points[i]!.x))));
  }
  const newtonCoefficients = columns.map((col) => col[0]!);
  // Expand Newton's form into ordinary coefficients: build up the products (x − x0)(x − x1)…
  let coefficients: Q[] = [q(0)];
  let basis: Q[] = [q(1)];
  for (let k = 0; k < n; k++) {
    const scaled = basis.map((b) => mul(b, newtonCoefficients[k]!));
    coefficients = Array.from({ length: Math.max(coefficients.length, scaled.length) }, (_, i) => add(coefficients[i] ?? q(0), scaled[i] ?? q(0)));
    // basis *= (x − x_k)
    const next: Q[] = Array.from({ length: basis.length + 1 }, () => q(0));
    basis.forEach((b, i) => {
      next[i + 1] = add(next[i + 1]!, b);
      next[i] = sub(next[i]!, mul(b, points[k]!.x));
    });
    basis = next;
  }
  while (coefficients.length > 1 && coefficients[coefficients.length - 1]!.n === 0n) coefficients.pop();
  const degree = coefficients.length - 1;

  const xs = (i: number) => showQ(points[i]!.x);
  const factor = (i: number) => (points[i]!.x.n === 0n ? 'x' : points[i]!.x.n < 0n ? `(x + ${showQ(q(-points[i]!.x.n, points[i]!.x.d))})` : `(x − ${xs(i)})`);
  const newtonForm = newtonCoefficients
    .map((c, k) => ({ c, k }))
    .filter(({ c, k }) => c.n !== 0n || k === 0)
    .map(({ c, k }, idx) => {
      const mag = showQ(c.n < 0n ? q(-c.n, c.d) : c);
      const coef = c.d === 1n ? mag : `(${mag})`;
      const prod = Array.from({ length: k }, (_, i) => factor(i)).join('');
      const body = k === 0 ? coef : mag === '1' ? prod : `${coef}${prod}`;
      return idx === 0 ? `${c.n < 0n ? '−' : ''}${body}` : ` ${c.n < 0n ? '−' : '+'} ${body}`;
    })
    .join('');

  const lagrange: LagrangeTerm[] = points.map((p, i) => {
    let num = q(1);
    let den = q(1);
    const top: string[] = [];
    const bottom: string[] = [];
    points.forEach((o, j) => {
      if (j === i) return;
      num = mul(num, sub(x, o.x));
      den = mul(den, sub(p.x, o.x));
      top.push(`(${showQ(x)} − ${paren(o.x)})`);
      bottom.push(`(${showQ(p.x)} − ${paren(o.x)})`);
    });
    const basisValue = div(num, den);
    return { working: `L${i} = ${top.join('')} / ${bottom.join('')} = ${showQ(num)} / ${showQ(den)} = ${showQ(basisValue)}`, basis: basisValue, contribution: mul(basisValue, p.y) };
  });
  const value = lagrange.reduce((acc, t) => add(acc, t.contribution), q(0));

  const sorted = [...points].sort((a, b) => toNumber(a.x) - toNumber(b.x));
  const h = sub(sorted[1]!.x, sorted[0]!.x);
  const equal = sorted.every((p, i) => i === 0 || eq(sub(p.x, sorted[i - 1]!.x), h));
  const notes: string[] = [];
  if (degree < n - 1) notes.push(`${n} points could need degree ${n - 1}, but these lie on a polynomial of degree ${degree}: the higher divided differences are 0.`);
  const lo = toNumber(sorted[0]!.x);
  const hi = toNumber(sorted[n - 1]!.x);
  if (toNumber(x) < lo || toNumber(x) > hi) notes.push(`x = ${showQ(x)} is outside the given points (${showQ(sorted[0]!.x)} to ${showQ(sorted[n - 1]!.x)}), so this is extrapolation and may be far from the true value.`);
  if (equal && n >= 3) notes.push(`The x values are equally spaced (h = ${showQ(h)}), so the Newton forward or backward difference formula would give the same polynomial.`);
  return {
    points,
    x,
    degree,
    columns,
    newtonCoefficients,
    newtonForm: `P(x) = ${newtonForm}`,
    coefficients,
    polynomial: `P(x) = ${showPoly(coefficients)}`,
    lagrange,
    value,
    valueText: `P(${showQ(x)}) = ${lagrange.map((t, i) => `${paren(points[i]!.y)} × ${paren(t.basis)}`).join(' + ')} = ${showQDecimal(value)}`,
    spacing: equal ? h : null,
    notes,
  };
}
