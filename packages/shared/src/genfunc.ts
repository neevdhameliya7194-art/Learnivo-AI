/**
 * Ordinary generating functions for counting: the number of solutions of
 * x₁ + x₂ + … + xₖ = n where each xᵢ comes from its own set of allowed values
 * (a range lo..hi, an unbounded range lo.., either with a step, or a list),
 * found as the coefficient of xⁿ in the product of one polynomial or series per variable.
 * When every set is a plain range (step 1), inclusion–exclusion on the upper limits gives
 * the same count in closed form. Deterministic, no AI.
 */

export const GENFUNC_LIMITS = { maxFactors: 8, maxValue: 200, maxN: 200 } as const;

export type GenFactor =
  | { kind: 'range'; lo: number; hi: number | null; step: number }
  | { kind: 'list'; values: number[] };

export interface GenFuncInput {
  factors: GenFactor[];
  n: number;
}

export interface GenFactorInfo {
  /** Allowed exponents up to n. */
  exponents: number[];
  /** The series written out, such as 1 + x + x² + x³. */
  series: string;
  /** A closed form, such as (1 − x⁴)/(1 − x) or x²/(1 − x). */
  closed: string;
  /** How the line was read, such as "0 to 3" or "multiples of 5 from 0". */
  meaning: string;
}

export interface GenFuncResult {
  input: GenFuncInput;
  factors: GenFactorInfo[];
  /** Coefficients c₀ … cₙ of the full product. */
  coeffs: number[];
  /** Coefficients after multiplying in factors 1, 1–2, 1–3, … (each up to xⁿ). */
  partial: number[][];
  count: number;
  /** Inclusion–exclusion check when every factor is a range with step 1, else null. */
  ie: { text: string; value: number } | null;
  answer: string;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
export function genSup(e: number): string {
  return String(e)
    .split('')
    .map((d) => SUP[Number(d)])
    .join('');
}

/** xᵉ written for a series: 1, x, x², … */
export function genPow(e: number): string {
  return e === 0 ? '1' : e === 1 ? 'x' : `x${genSup(e)}`;
}

function parseLine(line: string, i: number): { factor?: GenFactor; error?: string } {
  const s = line.trim().toLowerCase().replace(/\s+/g, ' ');
  const bad = `Line ${i}: write a range such as 0..3, 2.. (no upper limit), 0.. step 5, or a list such as 0,2,4.`;
  const big = `Line ${i}: use whole numbers from 0 to ${GENFUNC_LIMITS.maxValue}.`;
  const m = /^(\d+) ?\.\.(?: ?(\d+))?(?: ?step ?(\d+))?$/.exec(s);
  if (m) {
    const lo = Number(m[1]);
    const hi = m[2] === undefined ? null : Number(m[2]);
    const step = m[3] === undefined ? 1 : Number(m[3]);
    if (lo > GENFUNC_LIMITS.maxValue || (hi !== null && hi > GENFUNC_LIMITS.maxValue) || step > GENFUNC_LIMITS.maxValue) return { error: big };
    if (step < 1) return { error: `Line ${i}: the step must be at least 1.` };
    if (hi !== null && lo > hi) return { error: `Line ${i}: the lower limit ${lo} is above the upper limit ${hi}.` };
    return { factor: { kind: 'range', lo, hi, step } };
  }
  if (/^\d+( ?, ?\d+)*$/.test(s)) {
    const values = s.split(',').map((v) => Number(v.trim()));
    if (values.some((v) => v > GENFUNC_LIMITS.maxValue)) return { error: big };
    const seen = new Set<number>();
    for (const v of values) {
      if (seen.has(v)) return { error: `Line ${i}: the list repeats ${v}.` };
      seen.add(v);
    }
    return { factor: { kind: 'list', values: [...values].sort((a, b) => a - b) } };
  }
  return { error: bad };
}

export function parseGenFunc(factorText: string, nText: string): { values?: GenFuncInput; error?: string } {
  const lines = factorText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length);
  if (!lines.length) return { error: 'Type at least one variable: one line each, such as 0..3.' };
  if (lines.length > GENFUNC_LIMITS.maxFactors) return { error: `Use at most ${GENFUNC_LIMITS.maxFactors} variables (one line each).` };
  const factors: GenFactor[] = [];
  for (let i = 0; i < lines.length; i++) {
    const p = parseLine(lines[i]!, i + 1);
    if (p.error) return { error: p.error };
    factors.push(p.factor!);
  }
  const nt = nText.trim();
  if (!/^\d+$/.test(nt) || Number(nt) > GENFUNC_LIMITS.maxN) return { error: `The total n must be a whole number from 0 to ${GENFUNC_LIMITS.maxN}.` };
  return { values: { factors, n: Number(nt) } };
}

/** Allowed values of one factor up to n. */
export function genExponents(f: GenFactor, n: number): number[] {
  if (f.kind === 'list') return f.values.filter((v) => v <= n);
  const out: number[] = [];
  const top = f.hi === null ? n : Math.min(f.hi, n);
  for (let v = f.lo; v <= top; v += f.step) out.push(v);
  return out;
}

function seriesText(f: GenFactor): string {
  const join = (es: number[]) => es.map(genPow).join(' + ');
  if (f.kind === 'list') return join(f.values);
  const first = [0, 1, 2].map((j) => f.lo + j * f.step);
  if (f.hi === null) return `${join(first)} + …`;
  const all: number[] = [];
  for (let v = f.lo; v <= f.hi; v += f.step) all.push(v);
  if (all.length <= 5) return join(all);
  return `${join(first)} + … + ${genPow(all[all.length - 1]!)}`;
}

function closedText(f: GenFactor): string {
  if (f.kind === 'list') return f.values.length === 1 ? genPow(f.values[0]!) : 'the polynomial itself';
  const pre = f.lo === 0 ? '' : genPow(f.lo);
  const den = `(1 − ${genPow(f.step)})`;
  if (f.hi === null) return `${pre || '1'}/${den}`;
  const m = Math.floor((f.hi - f.lo) / f.step) + 1;
  if (m === 1) return genPow(f.lo);
  return `${pre}(1 − ${genPow(f.step * m)})/${den}`;
}

function meaningText(f: GenFactor): string {
  if (f.kind === 'list') return `one of ${f.values.join(', ')}`;
  const stepTxt = f.step === 1 ? '' : `, in steps of ${f.step}`;
  if (f.hi === null) return `at least ${f.lo}${stepTxt}`;
  if (f.lo === f.hi) return `exactly ${f.lo}`;
  return `${f.lo} to ${f.hi}${stepTxt}`;
}

function multiply(a: number[], es: number[], n: number): number[] {
  const out = new Array<number>(n + 1).fill(0);
  for (let i = 0; i <= n; i++) {
    if (!a[i]) continue;
    for (const e of es) {
      if (i + e > n) break;
      out[i + e] = out[i + e]! + a[i]!;
    }
  }
  return out;
}

/** C(m, r) for integers, 0 when m < r or m < 0. */
export function genBinom(m: number, r: number): number {
  if (r < 0 || m < r || m < 0) return 0;
  let v = 1;
  for (let j = 1; j <= r; j++) v = (v * (m - r + j)) / j;
  return Math.round(v);
}

function inclusionExclusion(factors: GenFactor[], n: number): { text: string; value: number } | null {
  if (!factors.every((f) => f.kind === 'range' && f.step === 1)) return null;
  const rs = factors as { kind: 'range'; lo: number; hi: number | null; step: number }[];
  const k = rs.length;
  const n2 = n - rs.reduce((s, f) => s + f.lo, 0);
  if (n2 < 0) return { text: `The lower limits already add up to more than ${n}, so the count is 0.`, value: 0 };
  const caps = rs.filter((f) => f.hi !== null).map((f) => f.hi! - f.lo + 1);
  // Group subsets by size: Σ over S of C(n′ − Σ capᵢ + k − 1, k − 1).
  const bySize = new Array<number>(caps.length + 1).fill(0);
  for (let mask = 0; mask < 1 << caps.length; mask++) {
    let size = 0;
    let cut = 0;
    for (let j = 0; j < caps.length; j++)
      if (mask & (1 << j)) {
        size++;
        cut += caps[j]!;
      }
    bySize[size] = bySize[size]! + genBinom(n2 - cut + k - 1, k - 1);
  }
  let value = 0;
  const parts: string[] = [];
  bySize.forEach((v, s) => {
    value += s % 2 ? -v : v;
    if (s === 0) parts.push(String(v));
    else if (v !== 0) parts.push(`${s % 2 ? '−' : '+'} ${v}`);
  });
  const shift = rs.some((f) => f.lo > 0) ? `Subtract the lower limits: n′ = ${n2}. ` : '';
  const base = `C(${n2} + ${k - 1}, ${k - 1})`;
  const text = caps.length
    ? `${shift}Start with ${base} = ${bySize[0]} solutions with no upper limits, then remove those that break a limit (inclusion–exclusion): ${parts.join(' ')} = ${value}.`
    : `${shift}With no upper limits it is stars and bars: ${base} = ${value}.`;
  return { text, value };
}

export function solveGenFunc(input: GenFuncInput): GenFuncResult {
  const { factors, n } = input;
  const infos: GenFactorInfo[] = factors.map((f) => ({ exponents: genExponents(f, n), series: seriesText(f), closed: closedText(f), meaning: meaningText(f) }));
  let acc = new Array<number>(n + 1).fill(0);
  acc[0] = 1;
  const partial: number[][] = [];
  for (const info of infos) {
    acc = multiply(acc, info.exponents, n);
    partial.push(acc);
  }
  const count = acc[n]!;
  const k = factors.length;
  const answer = `There ${count === 1 ? 'is 1 solution' : `are ${count} solutions`}: the coefficient of ${genPow(n)} in the product of the ${k} factor${k === 1 ? '' : 's'} is ${count}.`;
  return { input, factors: infos, coeffs: acc, partial, count, ie: inclusionExclusion(factors, n), answer };
}

/** Plain brute-force count for tests and practice checks. */
export function genBrute(input: GenFuncInput): number {
  const sets = input.factors.map((f) => genExponents(f, input.n));
  const go = (i: number, left: number): number => {
    if (i === sets.length) return left === 0 ? 1 : 0;
    let s = 0;
    for (const v of sets[i]!) if (v <= left) s += go(i + 1, left - v);
    return s;
  };
  return go(0, input.n);
}
