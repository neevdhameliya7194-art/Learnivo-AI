/**
 * Non-homogeneous linear recurrences aₙ = c1·aₙ₋₁ + c2·aₙ₋₂ + f(n), where f(n) is a polynomial of
 * degree at most 2 plus terms k·sⁿ. The homogeneous solution from the characteristic roots, the
 * trial form of the particular solution (multiplied by n when its term is already a root), its
 * coefficients, the constants from a0 and a1, and every term checked against the recurrence.
 * Deterministic, no AI.
 */

import { showLinRec } from './linrec';

export interface NhRecInput {
  c1: number;
  c2: number;
  /** Polynomial part of f(n): p[0] + p[1]·n + p[2]·n². */
  poly: [number, number, number];
  /** Exponential parts k·sⁿ (s ≠ 0, 1). */
  exps: { base: number; coef: number }[];
  a0: number;
  a1: number;
  /** Last term to list, 2 to 20. */
  n: number;
}

export interface NhRecResult {
  input: NhRecInput;
  /** f(n) written out. */
  fText: string;
  characteristic: string;
  roots: number[];
  repeated: boolean;
  homogeneous: string;
  /** Trial form with unknowns P, Q, R… */
  trial: string;
  /** Why some trial terms carry an extra n (or n²). */
  trialNote: string;
  /** Unknowns of the trial form with their values. */
  unknowns: { name: string; value: number }[];
  particular: string;
  A: number;
  B: number;
  closedForm: string;
  /** a0 … an by the recurrence itself. */
  terms: number[];
  /** a0 … an from the closed form, and its homogeneous and particular parts. */
  closed: number[];
  homPart: number[];
  partPart: number[];
  answer: string;
}

const num = (text: string) => {
  const t = text.trim().replace(/−/g, '-');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};
const SUB: Record<string, string> = { '0': '₀', '1': '₁', '2': '₂', '3': '₃', '4': '₄', '5': '₅', '6': '₆', '7': '₇', '8': '₈', '9': '₉' };
const SUP: Record<string, string> = { '2': '²', '3': '³', '4': '⁴' };
export const nhSub = (k: number) => `a${String(k).split('').map((ch) => SUB[ch]).join('')}`;

/** Reads f(n) such as "3·2^n + n^2 − 1", "5", "(−2)^n" or "4n + 3". */
export function parseNhForcing(text: string): { poly?: [number, number, number]; exps?: { base: number; coef: number }[]; error?: string } {
  const t = text.replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/ⁿ/g, '^n').replace(/²/g, '^2').replace(/[·×]/g, '*');
  if (!t) return { error: 'Type f(n), such as 3·2^n or n + 1. Use 0 for a homogeneous recurrence.' };
  const parts = t.replace(/(?<![(^*e])-/g, '+-').split('+').filter((x) => x !== '');
  const poly: [number, number, number] = [0, 0, 0];
  const exps: { base: number; coef: number }[] = [];
  for (const raw of parts) {
    // A coefficient before sⁿ needs a multiplication sign, so 32^n is read as 32ⁿ, never 3·2ⁿ.
    const N = String.raw`\d+\.?\d*|\.\d+`;
    const pw = new RegExp(`^(-?)(${N})?\\*?n(?:\\^(\\d))?$`).exec(raw);
    const ex = new RegExp(`^(-?)(?:(${N})\\*)?\\(?(-?(?:${N}))\\)?\\^n$`).exec(raw);
    const k0 = new RegExp(`^(-?)(${N})$`).exec(raw);
    const m = pw ?? ex ?? k0;
    if (!m) return { error: `"${raw.slice(0, 16)}" is not a term f(n) can have. Write terms like 5, 2n, n^2 or 3·2^n.` };
    const coef = (m[1] ? -1 : 1) * (m[2] ? Number(m[2]) : 1);
    if (pw) {
      const k = pw[3] ? Number(pw[3]) : 1;
      if (k > 2) return { error: 'The polynomial part of f(n) can go up to n^2.' };
      poly[k as 0 | 1 | 2] += coef;
    } else if (ex) {
      const base = Number(ex[3]);
      if (base === 0) return { error: '0^n is not allowed as a term of f(n).' };
      if (Math.abs(base) > 10) return { error: 'Use bases s between −10 and 10 in s^n.' };
      if (base === 1) poly[0] += coef;
      else {
        const have = exps.find((e) => e.base === base);
        if (have) have.coef += coef;
        else exps.push({ base, coef });
      }
    } else poly[0] += coef;
  }
  if ([...poly, ...exps.map((e) => e.coef)].some((v) => Math.abs(v) > 1000)) return { error: 'Keep the numbers in f(n) between −1000 and 1000.' };
  if (exps.filter((e) => e.coef !== 0).length > 2) return { error: 'Use at most two different bases s in f(n).' };
  return { poly, exps: exps.filter((e) => e.coef !== 0) };
}

export function parseNhRec(c1Text: string, c2Text: string, fText: string, a0Text: string, a1Text: string, nText: string): { values?: NhRecInput; error?: string } {
  const read = (text: string, name: string): number | string => {
    if (text.trim() === '') return `Type ${name}.`;
    const v = num(text);
    if (Number.isNaN(v)) return `${name}: "${text.trim()}" is not a number.`;
    return Math.abs(v) > 1000 ? `${name} must be between −1000 and 1000.` : v;
  };
  const c1 = read(c1Text, 'c1');
  if (typeof c1 === 'string') return { error: c1 };
  const c2 = read(c2Text, 'c2');
  if (typeof c2 === 'string') return { error: c2 };
  if (c2 === 0) return { error: 'c2 must not be 0: this lab solves second-order recurrences.' };
  if (c1 * c1 + 4 * c2 < 0) return { error: 'The characteristic roots are complex (c1² + 4·c2 < 0). This lab needs real roots; the homogeneous recurrence lab handles complex roots.' };
  const f = parseNhForcing(fText);
  if (!f.poly) return { error: f.error };
  const a0 = read(a0Text, 'a0');
  if (typeof a0 === 'string') return { error: a0 };
  const a1 = read(a1Text, 'a1');
  if (typeof a1 === 'string') return { error: a1 };
  const nt = nText.trim();
  if (!/^\d+$/.test(nt) || Number(nt) < 2 || Number(nt) > 20) return { error: 'List the terms up to n = 2 to 20 (a whole number).' };
  return { values: { c1, c2, poly: f.poly, exps: f.exps!, a0, a1, n: Number(nt) } };
}

const near = (x: number, y: number) => Math.abs(x - y) < 1e-7 * Math.max(1, Math.abs(x), Math.abs(y));
const baseText = (s: number) => (near(s, 1) ? '' : s < 0 ? `(${showLinRec(s)})ⁿ` : `${showLinRec(s)}ⁿ`);
/** n^k times sⁿ, leaving out factors equal to 1. */
const termText = (k: number, s: number) => [powText(k), baseText(s)].filter(Boolean).join('·');
const snap = (v: number) => (Math.abs(v - Math.round(v)) < 1e-9 * Math.max(1, Math.abs(v)) ? Math.round(v) : v);
const powText = (k: number) => (k === 0 ? '' : k === 1 ? 'n' : `n${SUP[String(k)]}`);

/** A sum of coefficient × term, e.g. 3·2ⁿ − n + 1. Zero terms are left out. */
function sum(terms: { coef: number | string; term: string }[]): string {
  const out: string[] = [];
  for (const { coef, term } of terms) {
    if (typeof coef === 'string') {
      const body = `${coef}${term ? `${/^[nr]/.test(term) ? '' : '·'}${term}` : ''}`;
      out.push(out.length ? `+ ${body}` : body);
      continue;
    }
    if (Math.abs(coef) < 1e-12) continue;
    const mag = Math.abs(coef);
    const body = term ? (near(mag, 1) ? term : `${showLinRec(mag)}${/^[nr]/.test(term) ? '' : '·'}${term}`) : showLinRec(mag);
    out.push(out.length ? `${coef < 0 ? '−' : '+'} ${body}` : `${coef < 0 ? '−' : ''}${body}`);
  }
  return out.length ? out.join(' ') : '0';
}

/** Solves M·x = y using rows taken in order until the system has full rank (Gaussian elimination with partial pivoting). */
function solveRows(rows: number[][], rhs: number[], u: number): number[] | null {
  const m = rows.map((r, i) => [...r, rhs[i]!]);
  const used: number[][] = [];
  for (const row of m) {
    const r = [...row];
    for (const p of used) {
      const col = p.findIndex((v, j) => j < u && Math.abs(v) > 1e-12);
      const f = r[col]! / p[col]!;
      for (let j = 0; j <= u; j++) r[j]! -= f * p[j]!;
    }
    const col = r.findIndex((v, j) => j < u && Math.abs(v) > 1e-9 * Math.max(1, ...row.slice(0, u).map(Math.abs)));
    if (col >= 0) used.push(r);
    if (used.length === u) break;
  }
  if (used.length < u) return null;
  const x = new Array<number>(u).fill(0);
  for (let i = used.length - 1; i >= 0; i--) {
    const p = used[i]!;
    const col = p.findIndex((v, j) => j < u && Math.abs(v) > 1e-12);
    let s = p[u]!;
    for (let j = 0; j < u; j++) if (j !== col) s -= p[j]! * x[j]!;
    x[col] = s / p[col]!;
  }
  return x;
}

export function solveNhRec(input: NhRecInput): NhRecResult {
  const { c1, c2, poly, exps, a0, a1, n } = input;
  const f = (k: number) => poly[0] + poly[1] * k + poly[2] * k * k + exps.reduce((s, e) => s + e.coef * e.base ** k, 0);
  const fText = sum([...exps.map((e) => ({ coef: e.coef, term: baseText(e.base) })), { coef: poly[2], term: 'n²' }, { coef: poly[1], term: 'n' }, { coef: poly[0], term: '' }]);
  const disc = c1 * c1 + 4 * c2;
  const sq = Math.sqrt(Math.max(0, disc));
  const repeated = Math.abs(disc) < 1e-12;
  const roots = repeated ? [c1 / 2] : [(c1 - sq) / 2, (c1 + sq) / 2];
  const mult = (x: number) => (repeated ? (near(roots[0]!, x) ? 2 : 0) : roots.filter((r) => near(r, x)).length);
  const characteristic = `${sum([{ coef: 1, term: 'r²' }, { coef: -c1, term: 'r' }, { coef: -c2, term: '' }])} = 0`;
  const r = roots.map(showLinRec);
  const homogeneous = sum(repeated ? [{ coef: 'A', term: termText(0, roots[0]!) }, { coef: 'B', term: termText(1, roots[0]!) }] : [{ coef: 'A', term: termText(0, roots[0]!) }, { coef: 'B', term: termText(0, roots[1]!) }]);

  // Trial form: one unknown per basis function, raised by n^m when its term solves the homogeneous part.
  const basis: { term: string; fn: (k: number) => number }[] = [];
  const notes: string[] = [];
  const deg = poly[2] ? 2 : poly[1] ? 1 : poly[0] ? 0 : -1;
  if (deg >= 0) {
    const m = mult(1);
    for (let j = deg; j >= 0; j--) basis.push({ term: powText(m + j), fn: (k) => k ** (m + j) });
    if (m) notes.push(`1 is a root${m === 2 ? ' twice' : ''}, so the polynomial trial is multiplied by ${powText(m)}.`);
  }
  for (const e of exps) {
    const m = mult(e.base);
    basis.push({ term: termText(m, e.base), fn: (k) => k ** m * e.base ** k });
    if (m) notes.push(`${showLinRec(e.base)} is a root${m === 2 ? ' twice' : ''}, so the ${baseText(e.base)} trial is multiplied by ${powText(m)}.`);
  }
  const letters = ['P', 'Q', 'R', 'S', 'U', 'V'];
  const trial = basis.length ? sum(basis.map((b, i) => ({ coef: letters[i]!, term: b.term }))) : '0';
  const L = (fn: (k: number) => number, k: number) => fn(k) - c1 * fn(k - 1) - c2 * fn(k - 2);
  const ks = Array.from({ length: 24 }, (_, i) => i + 2);
  const x = basis.length ? solveRows(ks.map((k) => basis.map((b) => L(b.fn, k))), ks.map(f), basis.length) ?? basis.map(() => 0) : [];
  const unknowns = basis.map((_, i) => ({ name: letters[i]!, value: Math.abs(x[i]!) < 1e-10 ? 0 : snap(x[i]!) }));
  const part = (k: number) => basis.reduce((s, b, i) => s + x[i]! * b.fn(k), 0);
  const particular = sum(basis.map((b, i) => ({ coef: unknowns[i]!.value, term: b.term })));

  // Constants from a0 and a1.
  const y0 = a0 - part(0);
  const y1 = a1 - part(1);
  let A: number;
  let B: number;
  if (repeated) {
    const q = roots[0]!;
    A = y0;
    B = y1 / q - A;
  } else {
    const [p, q] = roots as [number, number];
    B = (y1 - p * y0) / (q - p);
    A = y0 - B;
  }
  const hom = (k: number) => (repeated ? (A + B * k) * roots[0]! ** k : A * roots[0]! ** k + B * roots[1]! ** k);
  A = snap(A);
  B = snap(B);
  const homTerms = repeated ? [{ coef: A, term: termText(0, roots[0]!) }, { coef: B, term: termText(1, roots[0]!) }] : [{ coef: A, term: termText(0, roots[0]!) }, { coef: B, term: termText(0, roots[1]!) }];
  const closedForm = sum([...homTerms, ...basis.map((b, i) => ({ coef: unknowns[i]!.value, term: b.term }))]);

  const terms = [a0, a1];
  for (let k = 2; k <= n; k++) terms.push(c1 * terms[k - 1]! + c2 * terms[k - 2]! + f(k));
  const homPart = Array.from({ length: n + 1 }, (_, k) => hom(k));
  const partPart = Array.from({ length: n + 1 }, (_, k) => part(k));
  const closed = homPart.map((h, k) => h + partPart[k]!);
  const roundAll = (xs: number[]) => xs.map((v) => (Math.abs(v - Math.round(v)) < 1e-7 * Math.max(1, Math.abs(v)) ? Math.round(v) : v));
  return {
    input,
    fText,
    characteristic,
    roots,
    repeated,
    homogeneous,
    trial,
    trialNote: notes.length ? notes.join(' ') : basis.length ? 'No term of f(n) solves the homogeneous recurrence, so the trial form copies the shape of f(n).' : 'f(n) = 0, so there is no particular solution to find.',
    unknowns,
    particular,
    A,
    B,
    closedForm,
    terms: roundAll(terms),
    closed: roundAll(closed),
    homPart,
    partPart,
    answer: `aₙ = ${closedForm}; ${nhSub(n)} = ${showLinRec(roundAll(terms)[n]!)}. ${repeated ? `Repeated root ${r[0]}` : `Roots ${r.join(' and ')}`}.`,
  };
}
