/**
 * Exact differential equations M dx + N dy = 0 with polynomial M and N: the test ∂M/∂y = ∂N/∂x,
 * an integrating factor x^a·y^b when the test fails, and the solution F(x, y) = C through a point.
 * Deterministic, no AI.
 */

export const EXACT_LIMITS = { maxTerms: 6, maxPower: 6 } as const;

/** coef · x^px · y^py, times ln x or ln y when log is set. */
export interface ExactTerm {
  coef: number;
  px: number;
  py: number;
  log?: 'x' | 'y';
}

export interface ExactInput {
  M: ExactTerm[];
  N: ExactTerm[];
  x0: number;
  y0: number;
}

export interface ExactResult {
  input: ExactInput;
  /** ∂M/∂y and ∂N/∂x as given. */
  My: ExactTerm[];
  Nx: ExactTerm[];
  exact: boolean;
  /** Powers of the integrating factor x^a·y^b, or null when none works. */
  factor: { a: number; b: number } | null;
  /** M and N after multiplying. */
  M2: ExactTerm[];
  N2: ExactTerm[];
  F: ExactTerm[];
  /** F at the starting point. */
  C: number | null;
  /** dy/dx at the starting point; null where the curve is vertical or not defined. */
  slope: number | null;
  lines: string[];
  answer: string;
}

const EPS = 1e-9;
const near = (a: number, b: number) => Math.abs(a - b) < EPS * Math.max(1, Math.abs(a), Math.abs(b));

function gcd(a: number, b: number): number {
  return b ? gcd(b, a % b) : a;
}

/** A number as a whole number or a short fraction where it is one, else 4 significant figures. */
export function showExact(v: number): string {
  if (Math.abs(v) < EPS) return '0';
  for (let d = 1; d <= 60; d++) {
    const n = v * d;
    if (near(n, Math.round(n)) && Math.abs(n) < 1e6) {
      const g = gcd(Math.abs(Math.round(n)), d);
      const [p, q] = [Math.round(n) / g, d / g];
      return `${p}${q === 1 ? '' : `/${q}`}`.replace('-', '−');
    }
  }
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '−': '⁻' };
function power(v: string, p: number): string {
  if (Math.abs(p) < EPS) return '';
  if (near(p, 1)) return v;
  const t = showExact(p);
  return t.includes('/') || t.includes('.') ? `${v}^(${t})` : v + [...t].map((ch) => SUP[ch]).join('');
}

/** Terms as text, such as 3x²y − 2y + ln x. */
export function showExactTerms(terms: ExactTerm[]): string {
  if (!terms.length) return '0';
  return terms
    .map((t, i) => {
      const body = power('x', t.px) + power('y', t.py) + (t.log ? `${Math.abs(t.px) > EPS || Math.abs(t.py) > EPS ? ' ' : ''}ln ${t.log}` : '');
      const size = showExact(Math.abs(t.coef));
      const c = body && size === '1' ? '' : body && size.includes('/') ? `(${size})` : size;
      const sign = t.coef < 0 ? (i ? ' − ' : '−') : i ? ' + ' : '';
      return `${sign}${c}${body}`;
    })
    .join('');
}

function tidy(terms: ExactTerm[]): ExactTerm[] {
  const out: ExactTerm[] = [];
  for (const t of terms) {
    const same = out.find((o) => near(o.px, t.px) && near(o.py, t.py) && o.log === t.log);
    if (same) same.coef += t.coef;
    else out.push({ ...t });
  }
  return out.filter((t) => Math.abs(t.coef) > EPS);
}

const dx = (terms: ExactTerm[]) => tidy(terms.map((t) => ({ coef: t.coef * t.px, px: t.px - 1, py: t.py })));
const dy = (terms: ExactTerm[]) => tidy(terms.map((t) => ({ coef: t.coef * t.py, px: t.px, py: t.py - 1 })));
const times = (terms: ExactTerm[], a: number, b: number) => terms.map((t) => ({ ...t, px: t.px + a, py: t.py + b }));
const minus = (a: ExactTerm[], b: ExactTerm[]) => tidy([...a, ...b.map((t) => ({ ...t, coef: -t.coef }))]);

/** Value of a sum of terms; NaN where a power or logarithm is not defined. */
export function evalExact(terms: ExactTerm[], x: number, y: number): number {
  return terms.reduce((s, t) => s + t.coef * (Math.abs(t.px) < EPS ? 1 : x ** t.px) * (Math.abs(t.py) < EPS ? 1 : y ** t.py) * (t.log ? Math.log(Math.abs(t.log === 'x' ? x : y)) : 1), 0);
}

/** Reads a sum of terms in x and y. The name is used in the messages. */
export function parseExactPoly(name: string, text: string): { terms?: ExactTerm[]; error?: string } {
  const src = text
    .replace(/\s+/g, '')
    .replace(/[−–]/g, '-')
    .replace(/\*/g, '')
    .replace(/²/g, '^2')
    .replace(/³/g, '^3');
  const bad = `${name} should be a sum of terms like 3x^2y - 2y + 5.`;
  if (!src) return { error: bad };
  const parts = src.match(/[+-]?[^+-]+/g) ?? [];
  if (parts.join('') !== src) return { error: bad };
  if (parts.length > EXACT_LIMITS.maxTerms) return { error: `${name} may have at most ${EXACT_LIMITS.maxTerms} terms.` };
  const terms: ExactTerm[] = [];
  for (const p of parts) {
    const m = /^([+-]?)(\d+(?:\.\d+)?)?((?:[xy](?:\^\d+)?)*)$/.exec(p);
    if (!m || (!m[2] && !m[3])) return { error: bad };
    let [px, py] = [0, 0];
    for (const v of m[3]!.match(/[xy](\^\d+)?/g) ?? []) {
      const k = v.length > 1 ? Number(v.slice(2)) : 1;
      if (v[0] === 'x') px += k;
      else py += k;
    }
    if (px > EXACT_LIMITS.maxPower || py > EXACT_LIMITS.maxPower) return { error: `Powers in ${name} may be at most ${EXACT_LIMITS.maxPower}.` };
    terms.push({ coef: (m[1] === '-' ? -1 : 1) * Number(m[2] ?? 1), px, py });
  }
  const out = tidy(terms);
  return out.length ? { terms: out } : { error: `${name} is zero. Both parts are needed.` };
}

export function parseExact(f: { m: string; n: string; x0: string; y0: string }): { values?: ExactInput; error?: string } {
  const [m, n] = [parseExactPoly('M', f.m), parseExactPoly('N', f.n)];
  if (!m.terms) return { error: m.error };
  if (!n.terms) return { error: n.error };
  const [x0, y0] = [f.x0, f.y0].map((t) => Number(t.trim().replace('−', '-') || NaN)) as [number, number];
  if (!(Math.abs(x0) <= 10 && Math.abs(y0) <= 10)) return { error: 'The starting point must have x and y from −10 to 10.' };
  return { values: { M: m.terms, N: n.terms, x0, y0 } };
}

/**
 * Powers a and b that make x^a·y^b·(M dx + N dy) exact. Matching the coefficient of every
 * x^i·y^j gives linear equations m(q + b) = n(r + a).
 */
function findFactor(M: ExactTerm[], N: ExactTerm[]): { a: number; b: number } | null {
  const eqs: { u: number; v: number; w: number }[] = [];
  const add = (i: number, j: number) => {
    const m = M.find((t) => t.px === i && t.py === j + 1);
    const n = N.find((t) => t.px === i + 1 && t.py === j);
    // m·(j + 1 + b) − n·(i + 1 + a) = 0, written u·a + v·b = w.
    const [cm, cn] = [m?.coef ?? 0, n?.coef ?? 0];
    eqs.push({ u: -cn, v: cm, w: cn * (i + 1) - cm * (j + 1) });
  };
  for (const t of M) add(t.px, t.py - 1);
  for (const t of N) add(t.px - 1, t.py);
  const ok = (a: number, b: number) => eqs.every((e) => Math.abs(e.u * a + e.v * b - e.w) < 1e-7);
  const tries: [number, number][] = [[0, 0]];
  for (const e of eqs) {
    if (Math.abs(e.u) > EPS) tries.push([e.w / e.u, 0]);
    if (Math.abs(e.v) > EPS) tries.push([0, e.w / e.v]);
  }
  for (const e of eqs) {
    for (const g of eqs) {
      const det = e.u * g.v - g.u * e.v;
      if (Math.abs(det) > EPS) tries.push([(e.w * g.v - g.w * e.v) / det, (e.u * g.w - g.u * e.w) / det]);
    }
  }
  const hit = tries.find(([a, b]) => ok(a, b));
  return hit ? { a: hit[0] || 0, b: hit[1] || 0 } : null;
}

export function solveExact(input: ExactInput): ExactResult {
  const { M, N, x0, y0 } = input;
  const [My, Nx] = [dy(M), dx(N)];
  const exact = minus(My, Nx).length === 0;
  const factor = findFactor(M, N);
  const test = `∂M/∂y = ${showExactTerms(My)} and ∂N/∂x = ${showExactTerms(Nx)}, ${exact ? 'which are equal, so the equation is exact.' : 'which are not equal, so the equation is not exact.'}`;
  if (!factor) {
    return { input, My, Nx, exact, factor, M2: M, N2: N, F: [], C: null, slope: null, lines: [test, 'No factor of the form x^a·y^b makes it exact, whatever a and b are.'], answer: 'Not exact, and no integrating factor x^a·y^b exists. Another method is needed.' };
  }
  const { a, b } = factor;
  const [M2, N2] = [times(M, a, b), times(N, a, b)];
  // Integrate M over x with y held still, then add the terms of N that have no x.
  const fromM: ExactTerm[] = M2.map((t) => (near(t.px, -1) ? { coef: t.coef, px: 0, py: t.py, log: 'x' } : { coef: t.coef / (t.px + 1), px: t.px + 1, py: t.py }));
  const rest = N2.filter((t) => Math.abs(t.px) < EPS);
  const fromN: ExactTerm[] = rest.map((t) => (near(t.py, -1) ? { coef: t.coef, px: 0, py: 0, log: 'y' } : { coef: t.coef / (t.py + 1), px: 0, py: t.py + 1 }));
  const F = tidy([...fromM, ...fromN]);
  const value = evalExact(F, x0, y0);
  const C = Number.isFinite(value) ? value : null;
  const [m0, n0] = [evalExact(M, x0, y0), evalExact(N, x0, y0)];
  const slope = Math.abs(n0) < EPS ? null : -m0 / n0;
  const mu = power('x', a) + power('y', b);
  const text = showExactTerms(F);
  const dF = dy(fromM.filter((t) => !t.log));
  return {
    input,
    My,
    Nx,
    exact,
    factor,
    M2,
    N2,
    F,
    C,
    slope,
    lines: [
      test,
      ...(exact ? [] : [`Multiply by the integrating factor ${mu}: (${showExactTerms(M2)}) dx + (${showExactTerms(N2)}) dy = 0. Now both partial derivatives are ${showExactTerms(dy(M2))}.`]),
      `Integrate M over x, holding y still: ${showExactTerms(fromM)} + g(y).`,
      rest.length ? `Its derivative with respect to y is ${showExactTerms(dF)} + g′(y), and it must equal N, so g′(y) = ${showExactTerms(rest)} and g(y) = ${showExactTerms(fromN)}.` : 'Its derivative with respect to y already equals N, so g(y) is only a constant.',
      C === null ? `At (${showExact(x0)}, ${showExact(y0)}) the solution is not defined, so there is no curve through that point.` : `Through (${showExact(x0)}, ${showExact(y0)}): C = ${showExact(C)}${slope === null ? (Math.abs(m0) < EPS ? '. Both M and N are 0 there, so the direction is not fixed.' : ', where the curve is vertical.') : `, and the slope there is −M/N = ${showExact(slope)}.`}`,
    ],
    answer: `${exact ? 'Exact' : `Not exact, but ${mu} makes it exact`}. Solution: ${text} = C${C === null ? '' : `, with C = ${showExact(C)} through (${showExact(x0)}, ${showExact(y0)})`}.`,
  };
}
