/**
 * Cauchy's residue theorem for a rational function
 *   f(z) = N(z) ÷ ((z − a1)^m1 (z − a2)^m2 …)
 * and a circle |z − c| = R traversed once anticlockwise:
 *   ∮ f(z) dz = 2πi × (sum of the residues at the poles inside).
 * Residue at a pole a of order m: Res = g^(m−1)(a) ÷ (m − 1)!, with g(z) = (z − a)^m f(z).
 * g is expanded as a Taylor series about a (the numerator shifted to a, each other factor as a
 * binomial series), so the residue is its coefficient of (z − a)^(m−1). Deterministic, no AI.
 */
import { complexNumText } from './complexnum';

export const RESIDUE_LIMITS = { maxPoles: 6, maxOrder: 4, maxDegree: 8, maxPart: 100 } as const;

export interface ResZ {
  re: number;
  im: number;
}

export interface ResiduePole {
  at: ResZ;
  order: number;
}

export interface ResidueInput {
  /** Real numerator coefficients, highest power first. */
  num: number[];
  poles: ResiduePole[];
  centre: ResZ;
  radius: number;
}

export interface ResidueRow {
  at: ResZ;
  order: number;
  /** Distance from the centre of the circle. */
  distance: number;
  inside: boolean;
  residue: ResZ;
  note: string;
}

export interface ResidueResult {
  input: ResidueInput;
  rows: ResidueRow[];
  sumInside: ResZ;
  sumAll: ResZ;
  integral: ResZ;
  /** The integral ÷ π, which is often a tidy number. */
  overPi: ResZ;
  /** deg N ≤ deg D − 2: the residues of all the poles add to 0. */
  sumAllZero: boolean;
  numText: string;
  denText: string;
  answer: string;
}

type C = [number, number];
const add = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
const sub = (a: C, b: C): C => [a[0] - b[0], a[1] - b[1]];
const mul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const div = (a: C, b: C): C => {
  const d = b[0] * b[0] + b[1] * b[1];
  return [(a[0] * b[0] + a[1] * b[1]) / d, (a[1] * b[0] - a[0] * b[1]) / d];
};
const scale = (a: C, k: number): C => [a[0] * k, a[1] * k];

/** a + bi as text, with − and 4 significant figures. */
export const resZText = (z: ResZ) => complexNumText(z.re, z.im);

/** "x − c" for display, such as z − 1, z + 2, z − i or z − (1 + i); just x when c = 0. */
export function residueMinusText(x: string, c: ResZ): string {
  const left = / [+−] /.test(x) ? `(${x})` : x;
  if (c.re === 0 && c.im === 0) return x;
  const t = resZText(c);
  if (c.im === 0 || c.re === 0) return t.startsWith('−') ? `${left} + ${t.slice(1)}` : `${left} − ${t}`;
  return `${left} − (${t})`;
}

/** Parse a complex number such as 2, −i, 1 + 2i or 0.5 − 3i. */
export function parseResZ(text: string): ResZ | undefined {
  const t = text.replace(/\s+/g, '').replace(/−/g, '-').replace(/j/gi, 'i').toLowerCase();
  const num = '(?:\\d+(?:\\.\\d*)?|\\.\\d+)';
  let m: RegExpMatchArray | null;
  if ((m = t.match(new RegExp(`^([+-]?${num})$`)))) return { re: Number(m[1]), im: 0 };
  if ((m = t.match(new RegExp(`^([+-]?)(${num})?i$`)))) return { re: 0, im: (m[1] === '-' ? -1 : 1) * (m[2] ? Number(m[2]) : 1) };
  if ((m = t.match(new RegExp(`^([+-]?${num})([+-])(${num})?i$`)))) return { re: Number(m[1]), im: (m[2] === '-' ? -1 : 1) * (m[3] ? Number(m[3]) : 1) };
  return undefined;
}

const sup = (n: number) =>
  String(n)
    .split('')
    .map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)])
    .join('');

/** N(z) as text, such as z² − 3z + 2. */
export function residuePolyText(num: number[]): string {
  const deg = num.length - 1;
  const parts: string[] = [];
  num.forEach((c, i) => {
    if (c === 0) return;
    const p = deg - i;
    const mag = Math.abs(c);
    const coef = p > 0 && mag === 1 ? '' : complexNumText(mag, 0);
    const term = `${coef}${p > 0 ? 'z' : ''}${p > 1 ? sup(p) : ''}`;
    parts.push(parts.length ? `${c < 0 ? '−' : '+'} ${term}` : `${c < 0 ? '−' : ''}${term}`);
  });
  return parts.length ? parts.join(' ') : '0';
}

/** (z − a)^m as text. */
function factorText(p: ResiduePole): string {
  const { re, im } = p.at;
  let inner: string;
  if (re === 0 && im === 0) inner = 'z';
  else if (im === 0) inner = `z ${re < 0 ? '+' : '−'} ${complexNumText(Math.abs(re), 0)}`;
  else if (re === 0) inner = `z ${im < 0 ? '+' : '−'} ${complexNumText(0, Math.abs(im))}`;
  else inner = `z − (${complexNumText(re, im)})`;
  const base = inner === 'z' ? 'z' : `(${inner})`;
  return p.order > 1 ? `${base}${sup(p.order)}` : base;
}

export function parseResidue(numText: string, polesText: string, centreText: string, radiusText: string): { values?: ResidueInput; error?: string } {
  const L = RESIDUE_LIMITS;
  const nt = numText.trim().replace(/−/g, '-');
  if (!nt) return { error: 'Type the numerator’s coefficients, highest power first, such as 1 0 1 for z² + 1.' };
  const num = nt.split(/[\s,]+/).map(Number);
  if (num.some((x) => !Number.isFinite(x))) return { error: 'The numerator coefficients must be numbers, highest power first, such as 1 0 1 for z² + 1.' };
  while (num.length > 1 && num[0] === 0) num.shift();
  if (num.every((x) => x === 0)) return { error: 'The numerator is 0, so every residue and the integral are 0. Type a non-zero numerator.' };
  if (num.length - 1 > L.maxDegree) return { error: `Keep the numerator to degree ${L.maxDegree} or less.` };
  if (num.some((x) => Math.abs(x) > 1000)) return { error: 'Keep the numerator coefficients between −1000 and 1000.' };
  const items = polesText
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (!items.length) return { error: 'List the poles separated by commas, such as 1, −2, i. Add ^2 for a double pole.' };
  if (items.length > L.maxPoles) return { error: `Use at most ${L.maxPoles} different poles.` };
  const poles: ResiduePole[] = [];
  for (const item of items) {
    const [zPart, orderPart] = item.split('^') as [string, string | undefined];
    const at = parseResZ(zPart);
    if (!at) return { error: `"${item}" is not a pole. Write each like 2, −i or 1 + 2i, with ^2 for a double pole.` };
    if (Math.abs(at.re) > L.maxPart || Math.abs(at.im) > L.maxPart) return { error: `Keep the poles’ real and imaginary parts between −${L.maxPart} and ${L.maxPart}.` };
    const order = orderPart === undefined ? 1 : Number(orderPart.trim());
    if (!Number.isInteger(order) || order < 1 || order > L.maxOrder) return { error: `The order after ^ must be a whole number from 1 to ${L.maxOrder}.` };
    if (poles.some((p) => Math.hypot(p.at.re - at.re, p.at.im - at.im) < 1e-12)) return { error: `The pole ${resZText(at)} is listed twice. List it once with ^2 for a double pole.` };
    poles.push({ at, order });
  }
  if (poles.reduce((s, p) => s + p.order, 0) > L.maxDegree) return { error: `Keep the denominator to degree ${L.maxDegree} or less (add up the orders).` };
  const centre = parseResZ(centreText);
  if (!centre) return { error: `"${centreText.trim()}" is not a centre. Write it like 0, 1 or 1 + i.` };
  if (Math.abs(centre.re) > L.maxPart || Math.abs(centre.im) > L.maxPart) return { error: `Keep the centre’s parts between −${L.maxPart} and ${L.maxPart}.` };
  const radius = Number(radiusText.trim());
  if (!radiusText.trim() || !Number.isFinite(radius) || radius <= 0 || radius > 1000) return { error: 'The radius must be a number more than 0 and at most 1000.' };
  for (const p of poles) {
    if (Math.abs(Math.hypot(p.at.re - centre.re, p.at.im - centre.im) - radius) < 1e-9 * Math.max(1, radius)) return { error: `The pole ${resZText(p.at)} lies on the circle, so the integral is not defined. Change the radius or the centre.` };
  }
  return { values: { num, poles, centre, radius } };
}

/** Taylor coefficients of N(a + h), lowest power first (repeated synthetic division). */
function shiftPoly(num: number[], a: C): C[] {
  let coeffs: C[] = num.map((x) => [x, 0] as C);
  const out: C[] = [];
  while (coeffs.length) {
    const q: C[] = [];
    let acc: C = [0, 0];
    for (const c of coeffs) {
      acc = add(mul(acc, a), c);
      q.push(acc);
    }
    out.push(q.pop()!);
    coeffs = q;
  }
  return out;
}

/** Evaluate f at z directly (for the numerical check). */
export function residueEval(input: ResidueInput, z: ResZ): ResZ {
  const zc: C = [z.re, z.im];
  let n: C = [0, 0];
  for (const c of input.num) n = add(mul(n, zc), [c, 0]);
  let d: C = [1, 0];
  for (const p of input.poles) for (let k = 0; k < p.order; k++) d = mul(d, sub(zc, [p.at.re, p.at.im]));
  const f = div(n, d);
  return { re: f[0], im: f[1] };
}

export function solveResidue(input: ResidueInput): ResidueResult {
  const { num, poles, centre, radius } = input;
  const rows: ResidueRow[] = poles.map((p, idx) => {
    const a: C = [p.at.re, p.at.im];
    const m = p.order;
    // Series of g(a + h) to the power h^(m−1).
    let series: C[] = shiftPoly(num, a).slice(0, m);
    while (series.length < m) series.push([0, 0]);
    for (const [j, q] of poles.entries()) {
      if (j === idx) continue;
      const d = sub(a, [q.at.re, q.at.im]);
      // 1/(d + h)^k = d^(−k) Σ C(k + j − 1, j) (−h/d)^j
      const k = q.order;
      let dk: C = [1, 0];
      for (let t = 0; t < k; t++) dk = mul(dk, d);
      const base = div([1, 0], dk);
      const fac: C[] = [];
      let binom = 1;
      let pow: C = [1, 0];
      const minusInvD = scale(div([1, 0], d), -1);
      for (let t = 0; t < m; t++) {
        fac.push(scale(mul(base, pow), binom));
        binom = (binom * (k + t)) / (t + 1);
        pow = mul(pow, minusInvD);
      }
      const next: C[] = Array.from({ length: m }, () => [0, 0] as C);
      for (let s = 0; s < m; s++) for (let t = 0; s + t < m; t++) next[s + t] = add(next[s + t]!, mul(series[s]!, fac[t]!));
      series = next;
    }
    const res = series[m - 1]!;
    const residue = { re: res[0], im: res[1] };
    const distance = Math.hypot(p.at.re - centre.re, p.at.im - centre.im);
    const inside = distance < radius;
    const where = `|${residueMinusText(resZText(p.at), centre)}| = ${complexNumText(distance, 0)} ${inside ? '<' : '>'} ${complexNumText(radius, 0)}, so it is ${inside ? 'inside' : 'outside'}`;
    const how =
      m === 1
        ? `a simple pole: Res = lim (z − a) f(z) = N(a) ÷ (the other factors at a) = ${resZText(residue)}`
        : `a pole of order ${m}: Res = 1/${m - 1}! × d${m > 2 ? sup(m - 1) : ''}/dz${m > 2 ? sup(m - 1) : ''} [(z − a)${sup(m)} f(z)] at z = a = ${resZText(residue)}`;
    return { at: p.at, order: m, distance, inside, residue, note: `z = ${resZText(p.at)} is ${how}. ${where}${inside ? ' and counts.' : ' and does not count.'}` };
  });
  const sum = (rs: ResidueRow[]) => rs.reduce<C>((s, r) => add(s, [r.residue.re, r.residue.im]), [0, 0]);
  const si = sum(rows.filter((r) => r.inside));
  const sa = sum(rows);
  const integral = mul([0, 2 * Math.PI], si);
  const overPi = mul([0, 2], si);
  const degD = poles.reduce((s, p) => s + p.order, 0);
  const sumAllZero = num.length - 1 <= degD - 2;
  const insideCount = rows.filter((r) => r.inside).length;
  const numText = residuePolyText(num);
  const denText = poles.map(factorText).join(' ');
  const piText = (z: C) => {
    const t = complexNumText(z[0], z[1]);
    if (t === '0') return '0';
    if (t === '1') return 'π';
    if (t === '−1') return '−π';
    // Pure imaginary, such as −i or 0.5i: write it as −πi or 0.5πi.
    if (t.endsWith('i') && !/[+−] /.test(t.slice(1))) return `${t.slice(0, -1)}πi`;
    return /[+−] /.test(t.slice(1)) ? `(${t})π` : `${t}π`;
  };
  const sText = complexNumText(si[0], si[1]);
  const inside = `${insideCount} of ${rows.length} pole${rows.length === 1 ? '' : 's'} inside`;
  const answer = !insideCount
    ? `No pole lies inside the circle, so f is analytic there and ∮ f(z) dz = 0 (Cauchy’s theorem).`
    : sText === '0'
      ? `${inside}; their residues add to 0, so ∮ f(z) dz = 0.`
      : `${inside}; ${insideCount === 1 ? 'its residue is' : 'their residues add to'} ${sText}, so ∮ f(z) dz = 2πi × ${/^−|[+−] /.test(sText) ? `(${sText})` : sText} = ${piText(overPi)}${/π$|πi$/.test(piText(overPi)) && piText(overPi) !== complexNumText(integral[0], integral[1]) ? ` ≈ ${complexNumText(integral[0], integral[1])}` : ''}.`;
  return {
    input,
    rows,
    sumInside: { re: si[0], im: si[1] },
    sumAll: { re: sa[0], im: sa[1] },
    integral: { re: integral[0], im: integral[1] },
    overPi: { re: overPi[0], im: overPi[1] },
    sumAllZero,
    numText,
    denText,
    answer,
  };
}
