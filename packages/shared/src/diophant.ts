/**
 * The linear Diophantine equation ax + by = c in whole numbers. It has solutions exactly when
 * g = gcd(a, b) divides c. The extended Euclidean algorithm gives s and t with |a|s + |b|t = g;
 * multiplying by c/g gives one solution (x0, y0), and every solution is
 *   x = x0 + (b/g)t,   y = y0 − (a/g)t   for a whole number t.
 * The solutions with x ≥ 0 and y ≥ 0 are a range of t, so they can be counted without listing
 * them. For two coprime coin values a, b > 1 the largest amount that cannot be paid is
 * ab − a − b (the Frobenius number). Deterministic, no AI.
 */

export const DIOPHANT_LIMITS = { maxCoef: 10000, maxC: 1000000, maxListed: 8 } as const;

export interface DiophantInput {
  a: number;
  b: number;
  c: number;
}

export interface DiophantRow {
  /** Remainder r, with r = |a|·s + |b|·t. */
  r: number;
  /** Quotient used to reach this row (null for the first two rows). */
  q: number | null;
  s: number;
  t: number;
}

export interface DiophantPoint {
  t: number;
  x: number;
  y: number;
}

export interface DiophantResult {
  input: DiophantInput;
  /** The equation as printed, such as "6x + 9y = 30". */
  equation: string;
  g: number;
  rows: DiophantRow[];
  solvable: boolean;
  /** One solution from the extended Euclidean algorithm (0 when there is none). */
  x0: number;
  y0: number;
  /** x moves by stepX and y by stepY when t grows by 1. */
  stepX: number;
  stepY: number;
  /** "x = −10 + 3t, y = 10 − 2t", or '' when there is no solution. */
  general: string;
  /** Range of t with x ≥ 0 and y ≥ 0; null means no bound on that side. */
  tLo: number | null;
  tHi: number | null;
  /** How many solutions have x ≥ 0 and y ≥ 0; Infinity when a and b have opposite signs. */
  nonNegCount: number;
  /** The first few of them, in order of t. */
  nonNeg: DiophantPoint[];
  /** Consecutive solutions to draw. */
  shown: DiophantPoint[];
  /** ab − a − b when a, b > 1 are coprime, else null. */
  frobenius: number | null;
  /** How many positive amounts cannot be paid, (a − 1)(b − 1)/2, or null. */
  unpayable: number | null;
  frobeniusNote: string;
  answer: string;
}

export const DIOPHANT_EXAMPLES = [
  { label: '6x + 9y = 30', a: '6', b: '9', c: '30' },
  { label: 'No solution', a: '2', b: '4', c: '7' },
  { label: 'Coins of 5 and 7', a: '5', b: '7', c: '100' },
  { label: 'Opposite signs', a: '17', b: '-5', c: '4' },
] as const;

/** A whole number with a proper minus sign. */
export function diophantNum(n: number): string {
  return n < 0 ? `−${-n}` : String(n);
}

/** floor(p / q) in exact whole-number arithmetic, for either sign of q. */
const diophantFloorDiv = (p: number, q: number): number => {
  if (q < 0) return diophantFloorDiv(-p, -q);
  const m = ((p % q) + q) % q;
  return (p - m) / q + 0;
};
const diophantCeilDiv = (p: number, q: number) => -diophantFloorDiv(-p, q) + 0;

function diophantTerm(k: number, v: string, first: boolean): string {
  const mag = Math.abs(k) === 1 ? v : `${Math.abs(k)}${v}`;
  if (first) return k < 0 ? `−${mag}` : mag;
  return k < 0 ? ` − ${mag}` : ` + ${mag}`;
}

function diophantWhole(text: string): number | null {
  const s = text.trim().replace(/−/g, '-');
  if (!/^[-+]?\d+$/.test(s)) return null;
  return Number(s);
}

export function parseDiophant(aText: string, bText: string, cText: string): { values?: DiophantInput; error?: string } {
  const L = DIOPHANT_LIMITS;
  const a = diophantWhole(aText);
  if (a === null || a === 0 || Math.abs(a) > L.maxCoef) return { error: `a must be a whole number from −${L.maxCoef} to ${L.maxCoef}, and not 0.` };
  const b = diophantWhole(bText);
  if (b === null || b === 0 || Math.abs(b) > L.maxCoef) return { error: `b must be a whole number from −${L.maxCoef} to ${L.maxCoef}, and not 0.` };
  const c = diophantWhole(cText);
  if (c === null || Math.abs(c) > L.maxC) return { error: `c must be a whole number from −${L.maxC} to ${L.maxC}.` };
  return { values: { a, b, c } };
}

export function solveDiophant(input: DiophantInput): DiophantResult {
  const { a, b, c } = input;
  const A = Math.abs(a);
  const B = Math.abs(b);
  const equation = `${diophantTerm(a, 'x', true)}${diophantTerm(b, 'y', false)} = ${diophantNum(c)}`;
  // Extended Euclid: every row keeps r = A·s + B·t.
  const rows: DiophantRow[] = [
    { r: A, q: null, s: 1, t: 0 },
    { r: B, q: null, s: 0, t: 1 },
  ];
  while (rows.at(-1)!.r !== 0) {
    const p = rows.at(-2)!;
    const l = rows.at(-1)!;
    const q = Math.floor(p.r / l.r);
    rows.push({ r: p.r - q * l.r, q, s: p.s - q * l.s, t: p.t - q * l.t });
  }
  const last = rows.at(-2)!;
  const g = last.r;
  const solvable = c % g === 0;
  const frobOk = a > 1 && b > 1 && g === 1;
  const frobenius = frobOk ? a * b - a - b : null;
  const unpayable = frobOk ? ((a - 1) * (b - 1)) / 2 : null;
  const frobeniusNote = frobOk
    ? `With only ${a}s and ${b}s (no negative amounts), the largest total that cannot be made is ${a} × ${b} − ${a} − ${b} = ${frobenius}, and ${unpayable} positive total${unpayable === 1 ? '' : 's'} cannot be made at all.`
    : a > 0 && b > 0 && g > 1
      ? `With only ${a}s and ${b}s, every total that can be made is a multiple of ${g}, so there is no largest total that cannot be made.`
      : '';
  if (!solvable) {
    return {
      input, equation, g, rows, solvable, x0: 0, y0: 0, stepX: b / g, stepY: -a / g, general: '', tLo: null, tHi: null, nonNegCount: 0, nonNeg: [], shown: [], frobenius, unpayable, frobeniusNote,
      answer: `gcd(${A}, ${B}) = ${g} does not divide ${diophantNum(c)}, so ${equation} has no whole-number solutions: the left side is always a multiple of ${g}.`,
    };
  }
  const k = c / g;
  const x0 = Math.sign(a) * last.s * k + 0;
  const y0 = Math.sign(b) * last.t * k + 0;
  const u = b / g;
  const v = a / g;
  const at = (t: number): DiophantPoint => ({ t, x: x0 + u * t, y: y0 - v * t });
  // x ≥ 0: u·t ≥ −x0.   y ≥ 0: v·t ≤ y0.
  let lo: number | null = null;
  let hi: number | null = null;
  const lower = (n: number) => (lo = lo === null ? n : Math.max(lo, n));
  const upper = (n: number) => (hi = hi === null ? n : Math.min(hi, n));
  if (u > 0) lower(diophantCeilDiv(-x0, u));
  else upper(diophantFloorDiv(-x0, u));
  if (v > 0) upper(diophantFloorDiv(y0, v));
  else lower(diophantCeilDiv(y0, v));
  const tLo: number | null = lo;
  const tHi: number | null = hi;
  const nonNegCount = tLo !== null && tHi !== null ? Math.max(0, tHi - tLo + 1) : Infinity;
  const nonNeg: DiophantPoint[] = [];
  if (nonNegCount > 0) {
    const n = Math.min(nonNegCount, DIOPHANT_LIMITS.maxListed);
    // An unbounded range is listed from its one finite end, moving away from it.
    for (let i = 0; i < n; i++) nonNeg.push(at(tLo !== null ? tLo + i : tHi! - i));
  }
  let shown: DiophantPoint[];
  if (nonNegCount > 0) {
    const ts = nonNeg.slice(0, 5).map((p) => p.t);
    const from = Math.min(...ts) - 1;
    const to = Math.max(...ts) + 1;
    shown = Array.from({ length: to - from + 1 }, (_, i) => at(from + i));
  } else {
    // No solution in the first quadrant: draw the ones closest to the origin.
    const tc = Math.round(-(x0 * u - y0 * v) / (u * u + v * v));
    shown = [-2, -1, 0, 1, 2].map((d) => at(tc + d));
  }
  const line = (base: number, step: number) => (base === 0 ? diophantTerm(step, 't', true) : `${diophantNum(base)}${diophantTerm(step, 't', false)}`);
  const general = `x = ${line(x0, u)}, y = ${line(y0, -v)}`;
  const pt = (p: DiophantPoint) => `(${diophantNum(p.x)}, ${diophantNum(p.y)})`;
  let nn: string;
  if (nonNegCount === 0) nn = 'None of them has both x ≥ 0 and y ≥ 0.';
  else if (nonNegCount === Infinity) nn = `Infinitely many of them have x ≥ 0 and y ≥ 0, because a and b have opposite signs; the smallest is ${pt(nonNeg[0]!)}.`;
  else if (nonNegCount <= 4) nn = `${nonNegCount} of them ${nonNegCount === 1 ? 'has' : 'have'} x ≥ 0 and y ≥ 0: ${nonNeg.map(pt).join(', ')}.`;
  else nn = `${nonNegCount} of them have x ≥ 0 and y ≥ 0, from ${pt(at(tLo!))} to ${pt(at(tHi!))}.`;
  const answer = `gcd(${A}, ${B}) = ${g} divides ${diophantNum(c)}, so ${equation} has whole-number solutions. One is x = ${diophantNum(x0)}, y = ${diophantNum(y0)}; all of them are ${general} for any whole number t. ${nn}`;
  return { input, equation, g, rows, solvable, x0, y0, stepX: u, stepY: -v, general, tLo, tHi, nonNegCount, nonNeg, shown, frobenius, unpayable, frobeniusNote, answer };
}
