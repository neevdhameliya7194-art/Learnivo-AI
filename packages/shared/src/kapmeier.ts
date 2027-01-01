/**
 * Kaplan–Meier estimate of a survival curve from times to failure, some of them censored (the part
 * was still working when the watching stopped, written with a +), and the log-rank test for two groups.
 *   S(t) = product over failure times ti ≤ t of (1 − di / ni),  ni = still watched just before ti
 *   Greenwood: se = S · √Σ di / (ni (ni − di))
 *   log-rank: χ² = (OA − EA)² / V with one degree of freedom, E and V from the hypergeometric law
 * A part censored at a failure time still counts as at risk at that time. Deterministic, no AI.
 */

export const KAPMEIER_LIMITS = { min: 2, max: 40, maxTime: 100000 } as const;

export interface KapTime {
  t: number;
  /** True when the end was not seen. */
  open: boolean;
}

export interface KapInput {
  a: KapTime[];
  b: KapTime[];
}

export interface KapRow {
  t: number;
  risk: number;
  failed: number;
  /** Censored from this time up to the next failure. */
  open: number;
  s: number;
  /** Greenwood standard error; null when nobody is left, where the formula gives nothing. */
  se: number | null;
}

export interface KapCurve {
  n: number;
  failures: number;
  rows: KapRow[];
  /** Smallest failure time with S ≤ 0.5, or null when the curve never gets that low. */
  median: number | null;
  last: KapTime;
  lines: string[];
}

export interface KapTest {
  rows: { t: number; na: number; nb: number; d: number; da: number; e: number; v: number }[];
  observed: number;
  expected: number;
  variance: number;
  chi: number;
  p: number;
  differ: boolean;
}

export interface KapResult {
  input: KapInput;
  a: KapCurve;
  b: KapCurve | null;
  test: KapTest | null;
  answer: string;
}

export function showKap(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

function parseGroup(text: string, name: string): { values?: KapTime[]; error?: string } {
  const L = KAPMEIER_LIMITS;
  const parts = text.split(/[\s,;]+/).filter(Boolean);
  const values: KapTime[] = [];
  for (const p of parts) {
    const m = /^(\d+(?:\.\d+)?)(\+?)$/.exec(p);
    if (!m) return { error: `${name}: "${p}" is not a time. Write 12, or 12+ if it was still working then.` };
    const t = Number(m[1]);
    if (t <= 0 || t > L.maxTime) return { error: `${name}: times must be above 0 and at most ${L.maxTime}.` };
    values.push({ t, open: m[2] === '+' });
  }
  if (values.length < L.min || values.length > L.max) return { error: `${name}: give ${L.min} to ${L.max} times.` };
  if (values.every((v) => v.open)) return { error: `${name}: at least one time must be a failure, without a +.` };
  return { values: values.sort((x, y) => x.t - y.t || Number(x.open) - Number(y.open)) };
}

export function parseKapmeier(aText: string, bText: string): { values?: KapInput; error?: string } {
  const a = parseGroup(aText, 'Group A');
  if (!a.values) return { error: a.error };
  if (!bText.trim()) return { values: { a: a.values, b: [] } };
  const b = parseGroup(bText, 'Group B');
  if (!b.values) return { error: b.error };
  return { values: { a: a.values, b: b.values } };
}

const failTimes = (xs: KapTime[]) => [...new Set(xs.filter((x) => !x.open).map((x) => x.t))].sort((x, y) => x - y);
const atRisk = (xs: KapTime[], t: number) => xs.filter((x) => x.t >= t).length;
const failedAt = (xs: KapTime[], t: number) => xs.filter((x) => x.t === t && !x.open).length;

function curve(xs: KapTime[]): KapCurve {
  const times = failTimes(xs);
  let s = 1;
  let sum = 0;
  const lines: string[] = [];
  const rows = times.map((t, i): KapRow => {
    const risk = atRisk(xs, t);
    const failed = failedAt(xs, t);
    const next = times[i + 1] ?? Infinity;
    const before = s;
    // Written as one fraction, so that a curve that reaches zero is exactly zero.
    s = (s * (risk - failed)) / risk;
    if (risk > failed) sum += failed / (risk * (risk - failed));
    lines.push(`At ${showKap(t)}: ${risk} at risk, ${failed} ${failed === 1 ? 'fails' : 'fail'}. S = ${showKap(before)} × ${risk - failed}/${risk} = ${showKap(s)}.`);
    return { t, risk, failed, open: xs.filter((x) => x.open && x.t >= t && x.t < next).length, s, se: risk > failed ? s * Math.sqrt(sum) : null };
  });
  return { n: xs.length, failures: xs.filter((x) => !x.open).length, rows, median: rows.find((r) => r.s <= 0.5 + 1e-12)?.t ?? null, last: xs.at(-1)!, lines };
}

/** Upper tail of the chi-square distribution with one degree of freedom, by a series or a continued fraction. */
export function kapChiTail(x: number): number {
  if (x <= 0) return 1;
  const h = x / 2;
  const front = Math.sqrt(h / Math.PI) * Math.exp(-h);
  if (h < 1.5) {
    let term = 2;
    let sum = 2;
    for (let k = 1; k < 200 && term > 1e-17; k++) {
      term *= h / (k + 0.5);
      sum += term;
    }
    return 1 - front * sum;
  }
  let f = 0;
  for (let k = 200; k >= 1; k--) f = (k * (k - 0.5)) / (h + 2 * k + 0.5 - f);
  return front / (h + 0.5 - f);
}

function logRank(a: KapTime[], b: KapTime[]): KapTest {
  const rows = failTimes([...a, ...b]).map((t) => {
    const [na, nb] = [atRisk(a, t), atRisk(b, t)];
    const da = failedAt(a, t);
    const d = da + failedAt(b, t);
    const n = na + nb;
    return { t, na, nb, d, da, e: (d * na) / n, v: n > 1 ? (d * na * nb * (n - d)) / (n * n * (n - 1)) : 0 };
  });
  const observed = rows.reduce((x, r) => x + r.da, 0);
  const expected = rows.reduce((x, r) => x + r.e, 0);
  const variance = rows.reduce((x, r) => x + r.v, 0);
  const chi = variance > 0 ? (observed - expected) ** 2 / variance : 0;
  const p = kapChiTail(chi);
  return { rows, observed, expected, variance, chi, p, differ: p < 0.05 };
}

const half = (c: KapCurve, name: string) =>
  c.median === null ? `${name} stays above one half: ${showKap(c.rows.at(-1)!.s * 100)}% at the last failure.` : `${name} falls to one half or less at time ${showKap(c.median)}.`;

export function solveKapmeier(input: KapInput): KapResult {
  const a = curve(input.a);
  if (!input.b.length) return { input, a, b: null, test: null, answer: half(a, 'The curve') };
  const b = curve(input.b);
  const test = logRank(input.a, input.b);
  const p = test.p < 0.0001 ? 'p < 0.0001' : `p = ${showKap(test.p)}`;
  const answer = `${half(a, 'Curve A')} ${half(b, 'Curve B')} ${test.differ ? `The two curves differ (${p}).` : `The data do not show a difference (${p}).`}`;
  return { input, a, b, test, answer };
}
