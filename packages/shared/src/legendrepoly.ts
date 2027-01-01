/**
 * Legendre polynomials: the exact polynomial P_n, its value at x by Bonnet's recurrence, and any
 * polynomial rewritten as a sum of Legendre polynomials (a Fourier–Legendre series that ends).
 * Exact fractions throughout. Deterministic, no AI.
 */

export const LEGPOLY_LIMITS = { maxN: 8, maxDegree: 6, maxCoef: 99 } as const;

export interface LegInput {
  n: number;
  x: number;
  /** Coefficients of f, lowest power first. */
  f: number[];
}

export interface LegFrac {
  p: number;
  q: number;
}

export interface LegResult {
  input: LegInput;
  /** Whole-number coefficients of P_n over a common denominator, lowest power first. */
  coefs: number[];
  denom: number;
  poly: string;
  /** P_0(x) to P_n(x). */
  values: number[];
  recurrence: string[];
  /** f = Σ c_k P_k. */
  series: LegFrac[];
  seriesSteps: string[];
  seriesText: string;
  fText: string;
  /** ∫ P_n² over [−1, 1]. */
  norm: LegFrac;
  answer: string;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';

export function legShow(v: number): string {
  return String(Number(v.toPrecision(4)) + 0).replace('-', '−');
}

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : Math.abs(a));
const frac = (p: number, q: number): LegFrac => {
  const g = (gcd(p, q) || 1) * (q < 0 ? -1 : 1);
  return { p: p / g + 0, q: q / g };
};

export function legFracText(f: LegFrac): string {
  return `${f.p}${f.q === 1 ? '' : `/${f.q}`}`.replace('-', '−');
}

function polyText(cs: readonly number[]): string {
  const out: string[] = [];
  for (let k = cs.length - 1; k >= 0; k--) {
    const v = cs[k]!;
    if (!v) continue;
    const a = Math.abs(v);
    const x = k === 0 ? '' : k === 1 ? 'x' : `x${SUP[k]}`;
    out.push(`${v < 0 ? (out.length ? ' − ' : '−') : out.length ? ' + ' : ''}${a === 1 && k ? '' : a}${x}`);
  }
  return out.join('') || '0';
}

/** Whole-number coefficients of P_n over the smallest common denominator, lowest power first. */
export function legendreCoefs(n: number): { coefs: number[]; denom: number } {
  // P_n = 2^−n Σ_k (−1)^k C(n, k) C(2n − 2k, n) x^(n − 2k)
  const choose = (a: number, b: number) => {
    let v = 1;
    for (let i = 1; i <= b; i++) v = (v * (a - b + i)) / i;
    return Math.round(v);
  };
  const raw = Array<number>(n + 1).fill(0);
  for (let k = 0; 2 * k <= n; k++) raw[n - 2 * k] = (k % 2 ? -1 : 1) * choose(n, k) * choose(2 * n - 2 * k, n);
  const g = raw.reduce((a, b) => gcd(a, b), 2 ** n);
  return { coefs: raw.map((v) => v / g + 0), denom: 2 ** n / g };
}

/** P_0(x) to P_n(x) by the recurrence. */
export function legendreValues(n: number, x: number): number[] {
  const v = [1, x];
  for (let k = 1; k < n; k++) v.push(((2 * k + 1) * x * v[k]! - k * v[k - 1]!) / (k + 1));
  return v.slice(0, n + 1);
}

export function parseLegendrePoly(n: string, x: string, f: string): { values?: LegInput; error?: string } {
  const L = LEGPOLY_LIMITS;
  const num = (t: string) => {
    const u = t.trim().replace(/−/g, '-');
    return /^-?(\d+\.?\d*|\.\d+)$/.test(u) ? Number(u) + 0 : NaN;
  };
  const nv = num(n);
  if (!Number.isInteger(nv) || nv < 0 || nv > L.maxN) return { error: `n is a whole number from 0 to ${L.maxN}.` };
  const xv = num(x);
  if (!(Math.abs(xv) <= 1)) return { error: 'x is a number from −1 to 1.' };
  const cs = f.split(/[\s,;]+/).filter(Boolean).map(num);
  if (!cs.length) return { error: 'Type the coefficients of f, highest power first, such as 1 0 0 for x².' };
  if (cs.some((c) => !Number.isInteger(c) || Math.abs(c) > L.maxCoef)) return { error: `The coefficients of f are whole numbers from −${L.maxCoef} to ${L.maxCoef}.` };
  while (cs.length > 1 && cs[0] === 0) cs.shift();
  if (cs.length > L.maxDegree + 1) return { error: `f can have degree ${L.maxDegree} at most.` };
  return { values: { n: nv, x: xv, f: cs.reverse() } };
}

export function solveLegendrePoly(input: LegInput): LegResult {
  const s = legShow;
  const { n, x, f } = input;
  const { coefs, denom } = legendreCoefs(n);
  const inner = polyText(coefs);
  const poly = denom === 1 ? inner : `(${inner})/${denom}`;
  const values = legendreValues(n, x);
  const recurrence = values.map((v, k) =>
    k === 0 ? 'P0 = 1.' : k === 1 ? `P1 = x = ${s(x)}.` : `P${k} = (${2 * k - 1}·x·P${k - 1} − ${k - 1}·P${k - 2})/${k} = (${2 * k - 1} × ${s(x)} × ${s(values[k - 1]!)} − ${k - 1} × ${s(values[k - 2]!)})/${k} = ${s(v)}.`,
  );
  // Match the highest power, subtract, repeat.
  const rest = f.map((c) => frac(c, 1));
  const series: LegFrac[] = f.map(() => frac(0, 1));
  const seriesSteps: string[] = [];
  for (let k = f.length - 1; k >= 0; k--) {
    const top = rest[k]!;
    if (top.p === 0) continue;
    const { coefs: pc, denom: pd } = legendreCoefs(k);
    const c = frac(top.p * pd, top.q * pc[k]!);
    series[k] = c;
    for (let j = 0; j <= k; j++) {
      const a = rest[j]!;
      const [bp, bq] = [c.p * pc[j]!, c.q * pd];
      rest[j] = frac(a.p * bq - bp * a.q, a.q * bq);
    }
    const lead = frac(pc[k]!, pd);
    const power = k === 0 ? 'constant' : k === 1 ? 'x' : `x${SUP[k]}`;
    seriesSteps.push(`${k === 0 ? 'The constant left' : `The ${power} coefficient left`} is ${legFracText(top)} and P${k} has ${legFracText(lead)}, so c${k} = ${legFracText(c)}.`);
  }
  const parts: string[] = [];
  for (let k = series.length - 1; k >= 0; k--) {
    const c = series[k]!;
    if (!c.p) continue;
    const a = legFracText({ p: Math.abs(c.p), q: c.q });
    parts.push(`${c.p < 0 ? (parts.length ? ' − ' : '−') : parts.length ? ' + ' : ''}${a === '1' ? '' : c.q === 1 ? a : `(${a})`}P${k}`);
  }
  if (!seriesSteps.length) seriesSteps.push('f is 0, so every coefficient is 0.');
  return {
    input,
    coefs,
    denom,
    poly,
    values,
    recurrence,
    series,
    seriesSteps,
    seriesText: parts.join('') || '0',
    fText: polyText(f),
    norm: frac(2, 2 * n + 1),
    answer: `P${n}(x) = ${poly}, and P${n}(${s(x)}) = ${s(values[n]!)}.`,
  };
}
