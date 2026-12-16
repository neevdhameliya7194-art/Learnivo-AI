/**
 * Continuous random variables: a density f(x) = k·p(x) on [a, b] with p a polynomial of degree up
 * to 4. The constant k from ∫f = 1, the CDF, the mean, E[X²], variance and standard deviation,
 * P(c ≤ X ≤ d), the median and the mode, all from exact polynomial integrals (the median by
 * bisection on the CDF). Deterministic, no AI.
 */

export interface ContRvInput {
  /** Coefficients of p(x), lowest power first (index = power), up to x⁴. */
  coeffs: number[];
  a: number;
  b: number;
  c: number;
  d: number;
}

export interface ContRvResult {
  input: ContRvInput;
  /** Normalising constant k = 1/∫p. */
  k: number;
  /** ∫ from a to b of p(x) dx. */
  area: number;
  mean: number;
  ex2: number;
  variance: number;
  sd: number;
  /** P(c ≤ X ≤ d). */
  prob: number;
  median: number;
  /** x in [a, b] where f is largest (the first one, if several). */
  mode: number;
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showContRv = s4;

/** p(x) at x. */
export function contRvPoly(coeffs: number[], x: number): number {
  return coeffs.reduce((s, c, i) => s + c * x ** i, 0);
}

/** ∫ x^m·p(x) dx from lo to hi, exactly term by term. */
function moment(coeffs: number[], m: number, lo: number, hi: number): number {
  return coeffs.reduce((s, c, i) => s + (c * (hi ** (i + m + 1) - lo ** (i + m + 1))) / (i + m + 1), 0);
}

/** The polynomial as text, highest power first, e.g. "3x² − 2x + 1". */
export function showContRvPoly(coeffs: number[]): string {
  const sup = ['', '', '²', '³', '⁴'];
  const parts: string[] = [];
  for (let i = coeffs.length - 1; i >= 0; i--) {
    const c = coeffs[i]!;
    if (c === 0) continue;
    const mag = Math.abs(c);
    const body = i === 0 ? s4(mag) : `${mag === 1 ? '' : s4(mag)}x${sup[i]}`;
    parts.push(parts.length ? `${c < 0 ? '−' : '+'} ${body}` : `${c < 0 ? '−' : ''}${body}`);
  }
  return parts.length ? parts.join(' ') : '0';
}

/** Read "6x − 6x^2", "x^2 + 1", "3", "0.5x^3" into coefficients. */
export function parseContRvPoly(text: string): { coeffs?: number[]; error?: string } {
  const t = text.replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/²/g, '^2').replace(/³/g, '^3').replace(/⁴/g, '^4').replace(/\*/g, '');
  if (!t) return { error: 'Enter the shape of f(x), such as 6x − 6x^2 or x^2.' };
  const terms = t.match(/[+-]?[^+-]+/g);
  if (!terms || terms.join('') !== t) return { error: 'Write f(x) as terms like 3x^2, −x or 4 joined by + and −.' };
  const coeffs = [0, 0, 0, 0, 0];
  for (const term of terms) {
    const m = /^([+-]?)(\d*\.?\d*)(x(?:\^(\d+))?)?$/.exec(term);
    if (!m || (!m[2] && !m[3])) return { error: `“${term}” is not a term like 3x^2, −x or 4.` };
    const sign = m[1] === '-' ? -1 : 1;
    const coef = m[2] ? Number(m[2]) : 1;
    if (!Number.isFinite(coef)) return { error: `“${term}” is not a term like 3x^2, −x or 4.` };
    const power = m[3] ? (m[4] ? Number(m[4]) : 1) : 0;
    if (power > 4) return { error: 'Use powers of x up to x^4.' };
    coeffs[power]! += sign * coef;
  }
  while (coeffs.length > 1 && coeffs[coeffs.length - 1] === 0) coeffs.pop();
  return { coeffs };
}

export function parseContRv(poly: string, a: string, b: string, c: string, d: string): { values?: ContRvInput; error?: string } {
  const p = parseContRvPoly(poly);
  if (p.error) return { error: p.error };
  const nums: number[] = [];
  for (const [text, what] of [
    [a, 'the lower limit a'],
    [b, 'the upper limit b'],
    [c, 'c, the start of the interval asked about'],
    [d, 'd, the end of the interval asked about'],
  ] as const) {
    const v = Number(text.trim().replace('−', '-'));
    if (!text.trim() || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
    if (Math.abs(v) > 1000) return { error: `Keep ${what} between −1000 and 1000.` };
    nums.push(v);
  }
  const [lo, hi, c1, d1] = nums as [number, number, number, number];
  if (hi <= lo) return { error: 'The upper limit b must be greater than the lower limit a.' };
  if (d1 < c1) return { error: 'd must not be smaller than c.' };
  const coeffs = p.coeffs!;
  // A density is never negative: check a fine grid, both ends and the turning points.
  for (let i = 0; i <= 2000; i++) {
    const x = lo + ((hi - lo) * i) / 2000;
    if (contRvPoly(coeffs, x) < -1e-9 * Math.max(1, ...coeffs.map(Math.abs))) return { error: `f(x) is negative at x = ${s4(x)}, so it cannot be a probability density on [${s4(lo)}, ${s4(hi)}].` };
  }
  if (moment(coeffs, 0, lo, hi) <= 1e-12) return { error: 'The area under f(x) on [a, b] is 0, so no constant k can make it a density.' };
  return { values: { coeffs, a: lo, b: hi, c: c1, d: d1 } };
}

export function solveContRv(input: ContRvInput): ContRvResult {
  const { coeffs, a, b, c, d } = input;
  const area = moment(coeffs, 0, a, b);
  const k = 1 / area;
  const F = (x: number) => (x <= a ? 0 : x >= b ? 1 : k * moment(coeffs, 0, a, x));
  const mean = k * moment(coeffs, 1, a, b);
  const ex2 = k * moment(coeffs, 2, a, b);
  const variance = Math.max(0, ex2 - mean * mean);
  const sd = Math.sqrt(variance);
  const prob = F(d) - F(c);
  let lo = a;
  let hi = b;
  for (let i = 0; i < 200; i++) {
    const mid = (lo + hi) / 2;
    if (F(mid) < 0.5) lo = mid;
    else hi = mid;
  }
  const median = (lo + hi) / 2;
  // Mode: the largest density on a fine grid, polished by golden-section search round it.
  let best = a;
  const n = 4000;
  for (let i = 0; i <= n; i++) {
    const x = a + ((b - a) * i) / n;
    if (contRvPoly(coeffs, x) > contRvPoly(coeffs, best) + 1e-12) best = x;
  }
  let l = Math.max(a, best - (b - a) / n);
  let r = Math.min(b, best + (b - a) / n);
  for (let i = 0; i < 100; i++) {
    const m1 = l + (r - l) / 3;
    const m2 = r - (r - l) / 3;
    if (contRvPoly(coeffs, m1) < contRvPoly(coeffs, m2)) l = m1;
    else r = m2;
  }
  const polished = (l + r) / 2;
  const mode = contRvPoly(coeffs, polished) >= contRvPoly(coeffs, best) ? polished : best;
  const p = showContRvPoly(coeffs);
  const constant = coeffs.length === 1;
  const lines = [
    `∫ from ${s4(a)} to ${s4(b)} of (${p}) dx = ${s4(area)}, so k = 1/${s4(area)} = ${s4(k)} and f(x) = ${s4(k)}·(${p}) on [${s4(a)}, ${s4(b)}], 0 elsewhere`,
    `CDF F(x) = ∫ from ${s4(a)} to x of f(t) dt: F(${s4(a)}) = 0, F(${s4(b)}) = 1`,
    `Mean E[X] = ∫ x·f(x) dx = ${s4(mean)}`,
    `E[X²] = ∫ x²·f(x) dx = ${s4(ex2)}, so Var(X) = E[X²] − (E[X])² = ${s4(ex2)} − ${s4(mean)}² = ${s4(variance)} and σ = ${s4(sd)}`,
    `P(${s4(c)} ≤ X ≤ ${s4(d)}) = F(${s4(d)}) − F(${s4(c)}) = ${s4(F(d))} − ${s4(F(c))} = ${s4(prob)}`,
    `Median: F(m) = 0.5 at m = ${s4(median)}`,
    constant ? 'Mode: f is constant (a uniform distribution), so every x in the range is a mode' : `Mode: f is largest at x = ${s4(mode)}, where f = ${s4(k * contRvPoly(coeffs, mode))}`,
  ];
  const answer = `k = ${s4(k)}, mean ${s4(mean)}, variance ${s4(variance)}, P(${s4(c)} ≤ X ≤ ${s4(d)}) = ${s4(prob)}.`;
  return { input, k, area, mean, ex2, variance, sd, prob, median, mode, lines, answer };
}
