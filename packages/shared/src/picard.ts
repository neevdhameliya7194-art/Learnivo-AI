/**
 * Picard's method of successive approximations for y′ = f(x, y), y(x0) = y0, where f is a
 * polynomial: y(n+1) = y0 + ∫ f(t, y(n)) dt from x0 to x. The integrals are exact, with
 * fractions of big whole numbers. The reference value comes from small Runge–Kutta steps.
 * Deterministic, no AI.
 */

export interface PicardFrac {
  n: bigint;
  d: bigint;
}

export interface PicardTerm {
  c: PicardFrac;
  /** Powers of x and y. */
  a: number;
  b: number;
}

export interface PicardInput {
  terms: PicardTerm[];
  x0: PicardFrac;
  y0: PicardFrac;
  /** Where y is wanted. */
  at: number;
  rounds: number;
}

export interface PicardRow {
  round: number;
  /** Coefficients of 1, u, u²… with u = x − x0. */
  poly: PicardFrac[];
  text: string;
  value: number;
  /** Largest number of first terms that no longer change in the next round. */
  settled: number;
  /** The next round gives the same polynomial, so this is the exact solution. */
  done: boolean;
}

export interface PicardResult {
  input: PicardInput;
  rows: PicardRow[];
  /** Reference value, or null when the solution runs away before the point. */
  exact: number | null;
  answer: string;
}

export interface PicardFields {
  f: string;
  x0: string;
  y0: string;
  at: string;
  rounds: string;
}

export const PICARD_EXAMPLES: { label: string; fields: PicardFields }[] = [
  { label: 'y′ = x + y', fields: { f: 'x + y', x0: '0', y0: '1', at: '1', rounds: '4' } },
  { label: 'y′ = y', fields: { f: 'y', x0: '0', y0: '1', at: '1', rounds: '5' } },
  { label: 'y′ = x² + y²', fields: { f: 'x^2 + y^2', x0: '0', y0: '0', at: '1', rounds: '3' } },
  { label: 'y′ = 1 + y²', fields: { f: '1 + y^2', x0: '0', y0: '0', at: '1.2', rounds: '4' } },
];

const big = (v: number) => BigInt(v);
const ZERO: PicardFrac = { n: big(0), d: big(1) };

export function picardFrac(n: bigint, d: bigint): PicardFrac {
  let a = n < big(0) ? -n : n;
  let b = d;
  while (b) [a, b] = [b, a % b];
  return a ? { n: n / a, d: d / a } : ZERO;
}
const add = (p: PicardFrac, q: PicardFrac) => picardFrac(p.n * q.d + q.n * p.d, p.d * q.d);
const mul = (p: PicardFrac, q: PicardFrac) => picardFrac(p.n * q.n, p.d * q.d);

export function picardNumber(p: PicardFrac): number {
  // Very long numbers are shortened together, so neither overflows.
  const extra = Math.max(0, String(p.d).length - 250, String(p.n).length - 250);
  const cut = BigInt('1' + '0'.repeat(extra));
  return Number(p.n / cut) / Number(p.d / cut);
}

export function fmtPicard(v: number): string {
  return String(Number(v.toPrecision(5))).replace('-', '−');
}

/** A decimal or a fraction such as −0.5 or 1/3. */
function readFrac(s: string): PicardFrac | null {
  const m = s.trim().replace('−', '-').match(/^(-?)(\d{1,4})(?:\.(\d{1,3}))?(?:\/(\d{1,4}))?$/);
  if (!m || (m[4] !== undefined && (m[3] !== undefined || Number(m[4]) === 0))) return null;
  const tail = m[3] ?? '';
  const top = BigInt(m[2]! + tail) * big(m[1] ? -1 : 1);
  return picardFrac(top, m[4] ? BigInt(m[4]) : BigInt('1' + '0'.repeat(tail.length)));
}

export function parsePicard(t: PicardFields): { values?: PicardInput; error?: string } {
  const clean = t.f.toLowerCase().replace(/\s+/g, '').replace(/−/g, '-').replace(/[·*]/g, '').replace(/²/g, '^2').replace(/³/g, '^3');
  if (!clean) return { error: 'Type f(x, y), such as x + y or 1 + y^2.' };
  const parts = clean.match(/[+-]?[^+-]+/g) ?? [];
  if (parts.join('') !== clean) return { error: 'Check the plus and minus signs in f(x, y).' };
  if (parts.length > 5) return { error: 'Use at most 5 terms in f(x, y).' };
  const terms: PicardTerm[] = [];
  for (const p of parts) {
    const m = p.match(/^([+-]?)(\d+(?:\.\d+)?(?:\/\d+)?)?(x(?:\^(\d))?)?(y(?:\^(\d))?)?$/);
    if (!m || (!m[2] && !m[3] && !m[5])) return { error: `"${p.replace(/^\+/, '')}" is not a term such as 3, 2x, y^2 or x y.` };
    const c = readFrac(`${m[1] === '-' ? '-' : ''}${m[2] ?? '1'}`);
    if (!c) return { error: `The number in "${p.replace(/^\+/, '')}" is too long or not a number.` };
    const a = m[3] ? Number(m[4] ?? 1) : 0;
    const b = m[5] ? Number(m[6] ?? 1) : 0;
    if (a > 3 || b > 2) return { error: 'Use powers of x up to 3 and of y up to 2.' };
    terms.push({ c, a, b });
  }
  const x0 = readFrac(t.x0);
  const y0 = readFrac(t.y0);
  if (!x0 || !y0 || Math.abs(picardNumber(x0)) > 100 || Math.abs(picardNumber(y0)) > 100) return { error: 'The starting x and y are numbers from −100 to 100, such as 0.5 or 1/3.' };
  const at = readFrac(t.at);
  const far = at ? Math.abs(picardNumber(at) - picardNumber(x0)) : 0;
  if (!at || !(far > 0 && far <= 5)) return { error: 'Choose a point other than the start, at most 5 away from it.' };
  const rounds = Number(t.rounds.trim() || 'x');
  if (!(Number.isInteger(rounds) && rounds >= 1 && rounds <= 5)) return { error: 'Use 1 to 5 rounds (a whole number).' };
  if (rounds > 4 && terms.some((t) => t.b === 2)) return { error: 'With y² in f(x, y) use at most 4 rounds: the polynomials grow very long.' };
  return { values: { terms, x0, y0, at: picardNumber(at), rounds } };
}

const times = (p: PicardFrac[], q: PicardFrac[]) => {
  const out = Array.from({ length: p.length + q.length - 1 }, () => ZERO);
  p.forEach((a, i) => q.forEach((b, j) => (out[i + j] = add(out[i + j]!, mul(a, b)))));
  return out;
};

/** One round: y0 plus the integral of f(x, y) with the last polynomial put in for y. */
export function picardNext(v: Pick<PicardInput, 'terms' | 'x0' | 'y0'>, y: PicardFrac[]): PicardFrac[] {
  let sum: PicardFrac[] = [ZERO];
  for (const t of v.terms) {
    let p: PicardFrac[] = [t.c];
    for (let i = 0; i < t.a; i++) p = times(p, [v.x0, { n: big(1), d: big(1) }]);
    for (let i = 0; i < t.b; i++) p = times(p, y);
    sum = Array.from({ length: Math.max(sum.length, p.length) }, (_, i) => add(sum[i] ?? ZERO, p[i] ?? ZERO));
  }
  const out = [v.y0, ...sum.map((s, i) => mul(s, { n: big(1), d: big(i + 1) }))];
  while (out.length > 1 && !out.at(-1)!.n) out.pop();
  return out;
}

export function picardValue(poly: PicardFrac[], u: number): number {
  return poly.reduceRight((s, k) => s * u + picardNumber(k), 0);
}

const SUPER = '⁰¹²³⁴⁵⁶⁷⁸⁹';

/** The polynomial in words of math, lowest power first; long ones are cut after eight terms. */
export function picardText(poly: PicardFrac[], x0: PicardFrac): string {
  const shown = x0.d === big(1) ? String(x0.n < big(0) ? -x0.n : x0.n) : `${x0.n < big(0) ? -x0.n : x0.n}/${x0.d}`;
  const base = !x0.n ? 'x' : `(x ${x0.n < big(0) ? '+' : '−'} ${shown})`;
  const terms = poly.map((k, i) => ({ k, i })).filter((x) => x.k.n);
  if (!terms.length) return '0';
  const text = terms.slice(0, 8).map(({ k, i }, j) => {
    const top = k.n < big(0) ? -k.n : k.n;
    const power = i === 0 ? '' : i === 1 ? base : `${base}${[...String(i)].map((d) => SUPER[Number(d)]).join('')}`;
    const long = String(top).length + String(k.d).length > 14;
    const size = long ? fmtPicard(Math.abs(picardNumber(k))) : k.d === big(1) ? (top === big(1) && i ? '' : String(top)) : `${top}/${k.d}`;
    const sign = k.n < big(0) ? (j ? ' − ' : '−') : j ? ' + ' : '';
    return `${sign}${size}${size && power ? '·' : ''}${power}`;
  });
  return text.join('') + (terms.length > 8 ? ` + … (${terms.length} terms)` : '');
}

/** Points of the true solution from the start to `end`; stops early when it runs away. */
export function picardCurve(v: PicardInput, end: number, steps: number): { x: number; y: number }[] {
  const terms = v.terms.map((t) => ({ ...t, k: picardNumber(t.c) }));
  const f = (x: number, y: number) => terms.reduce((s, t) => s + t.k * x ** t.a * y ** t.b, 0);
  let x = picardNumber(v.x0);
  let y = picardNumber(v.y0);
  const h = (end - x) / steps;
  const out = [{ x, y }];
  for (let i = 0; i < steps; i++) {
    const k1 = f(x, y);
    const k2 = f(x + h / 2, y + (h * k1) / 2);
    const k3 = f(x + h / 2, y + (h * k2) / 2);
    const k4 = f(x + h, y + h * k3);
    y += (h * (k1 + 2 * k2 + 2 * k3 + k4)) / 6;
    x = picardNumber(v.x0) + h * (i + 1);
    if (!(Math.abs(y) < 1e6)) break;
    out.push({ x, y });
  }
  return out;
}

export function solvePicard(input: PicardInput): PicardResult {
  const { x0, y0, at, rounds } = input;
  const same = (p?: PicardFrac, q?: PicardFrac) => (p ?? ZERO).n === (q ?? ZERO).n && (p ?? ZERO).d === (q ?? ZERO).d;
  const polys: PicardFrac[][] = [[y0]];
  // One more round than shown, to see which terms are settled.
  for (let i = 0; i <= rounds; i++) polys.push(picardNext(input, polys[i]!));
  const rows = polys.slice(0, rounds + 1).map((poly, i): PicardRow => {
    const next = polys[i + 1]!;
    let settled = 0;
    while (settled < Math.max(poly.length, next.length) && same(poly[settled], next[settled])) settled++;
    return { round: i, poly, text: picardText(poly, x0), value: picardValue(poly, at - picardNumber(x0)), settled, done: settled === Math.max(poly.length, next.length) };
  });
  const steps = 20000;
  const curve = picardCurve(input, at, steps);
  const exact = curve.length === steps + 1 ? curve.at(-1)!.y : null;
  const end = rows.at(-1)!;
  const f = fmtPicard;
  const count = `${rounds} ${rounds === 1 ? 'round' : 'rounds'}`;
  return {
    input,
    rows,
    exact,
    answer: `After ${count}, y(${f(at)}) ≈ ${f(end.value)}. ${exact === null ? 'The true solution runs away to infinity before this point.' : `The true value is ${f(exact)}.`}`,
  };
}
