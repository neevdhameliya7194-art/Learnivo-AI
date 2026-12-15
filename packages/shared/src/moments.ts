/**
 * Moments, skewness and kurtosis the way statistics courses work them: moments μ′r about an
 * arbitrary origin A from the table of d = x − A and f·dʳ (population moments, divided by N), the
 * central moments from the conversion formulas
 *   μ2 = μ′2 − μ′1², μ3 = μ′3 − 3μ′2μ′1 + 2μ′1³, μ4 = μ′4 − 4μ′3μ′1 + 6μ′2μ′1² − 3μ′1⁴,
 * then β1 = μ3²/μ2³, β2 = μ4/μ2², γ1 and γ2 = β2 − 3, and Karl Pearson's coefficient
 * 3(mean − median)/σ. Data can be raw values, a frequency table or class intervals (mid-values), or
 * the four moments about a point can be typed directly. Deterministic, no AI.
 */
import { sig4 } from './thermo';

export const MOMENTS_LIMITS = { rows: 30, raw: 200 } as const;

export interface MomentsRow {
  x: number;
  f: number;
  /** Class limits when the data are grouped. */
  lo: number | null;
  hi: number | null;
}

export interface MomentsInput {
  mode: 'data' | 'moments';
  rows: MomentsRow[];
  grouped: boolean;
  /** The origin A; null means the lab chooses one. */
  origin: number | null;
  /** μ′1…μ′4 about A, in "moments" mode. */
  given: number[] | null;
}

export interface MomentsResult {
  input: MomentsInput;
  A: number;
  n: number | null;
  /** Per row: d, f·d, f·d², f·d³, f·d⁴. */
  table: { x: number; f: number; label: string; d: number; fd: number[] }[];
  sums: number[];
  raw: number[];
  mean: number;
  central: [number, number, number, number];
  sd: number;
  beta1: number;
  beta2: number;
  gamma1: number;
  gamma2: number;
  median: number | null;
  pearson: number | null;
  skew: string;
  kurt: string;
  steps: string[];
  answer: string;
}

export const MOMENTS_EXAMPLES = [
  { label: 'Moments about 5', mode: 'moments', text: '2, 20, 40, 50', origin: '5' },
  { label: 'Five values', mode: 'data', text: '2 3 7 8 10', origin: '7' },
  { label: 'Frequency table', mode: 'data', text: '1: 2\n2: 8\n3: 6\n4: 3\n5: 1', origin: '3' },
  { label: 'Class intervals', mode: 'data', text: '0-10: 5\n10-20: 10\n20-30: 20\n30-40: 10\n40-50: 5', origin: '25' },
  { label: 'Long right tail', mode: 'data', text: '1: 10\n2: 14\n3: 8\n4: 4\n5: 2\n6: 1\n10: 1', origin: '' },
] as const;

const S = (v: number) => sig4(v);
const N = (t: string) => {
  const s = t.trim().replace(/[−–]/g, '-');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN;
};

export function parseMoments(mode: 'data' | 'moments', text: string, originText: string): { values?: MomentsInput; error?: string } {
  const o = originText.trim();
  let origin: number | null = null;
  if (o) {
    origin = N(o);
    if (!Number.isFinite(origin)) return { error: 'The origin A must be a number, or leave it empty.' };
  }
  if (mode === 'moments') {
    if (origin === null) return { error: 'Type the point A the moments are taken about.' };
    const parts = text
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map(N);
    if (parts.length !== 4 || parts.some((v) => !Number.isFinite(v))) return { error: 'Type the four moments μ′1, μ′2, μ′3, μ′4 about A, such as 2, 20, 40, 50.' };
    if (parts[1]! - parts[0]! ** 2 <= 1e-12) return { error: 'μ′2 must be bigger than μ′1², or the variance would not be positive.' };
    return { values: { mode, rows: [], grouped: false, origin, given: parts } };
  }
  const lines = text
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type the data: numbers, or one "value: frequency" line each.' };
  const rows: MomentsRow[] = [];
  let grouped = false;
  if (lines.some((l) => l.includes(':'))) {
    if (lines.length > MOMENTS_LIMITS.rows) return { error: `Use at most ${MOMENTS_LIMITS.rows} lines.` };
    for (const [i, line] of lines.entries()) {
      const m = /^(.+?):\s*(.+)$/.exec(line);
      if (!m) return { error: `Line ${i + 1} needs a value or class, a colon and a frequency, such as 3: 8 or 10-20: 5.` };
      const f = N(m[2]!);
      if (!Number.isFinite(f) || f < 0) return { error: `The frequency on line ${i + 1} must be a number of at least 0.` };
      const cls = /^(-?\d+\.?\d*)\s*(?:-|–|to)\s*(-?\d+\.?\d*)$/.exec(m[1]!.trim().replace(/−/g, '-'));
      if (cls) {
        const lo = Number(cls[1]);
        const hi = Number(cls[2]);
        if (!(hi > lo)) return { error: `The class on line ${i + 1} must go from a smaller to a bigger number.` };
        if (rows.length && !grouped) return { error: 'Use either single values or classes such as 10-20, not both.' };
        grouped = true;
        rows.push({ x: (lo + hi) / 2, f, lo, hi });
      } else {
        const x = N(m[1]!);
        if (!Number.isFinite(x)) return { error: `"${m[1]!.trim()}" on line ${i + 1} is not a number or a class such as 10-20.` };
        if (grouped) return { error: 'Use either single values or classes such as 10-20, not both.' };
        rows.push({ x, f, lo: null, hi: null });
      }
    }
    if (!grouped && new Set(rows.map((r) => r.x)).size !== rows.length) return { error: 'A value appears on two lines; add its frequencies together.' };
    if (grouped) {
      rows.sort((a, b) => a.lo! - b.lo!);
      for (let i = 1; i < rows.length; i++) if (rows[i]!.lo! < rows[i - 1]!.hi! - 1e-9) return { error: 'The classes overlap.' };
    } else rows.sort((a, b) => a.x - b.x);
  } else {
    const vals = text
      .split(/[\s,;]+/)
      .filter(Boolean)
      .map((t) => ({ t, v: N(t) }));
    const bad = vals.find((v) => !Number.isFinite(v.v));
    if (bad) return { error: `"${bad.t}" is not a number.` };
    if (vals.length > MOMENTS_LIMITS.raw) return { error: `Use at most ${MOMENTS_LIMITS.raw} values.` };
    const counts = new Map<number, number>();
    for (const { v } of vals) counts.set(v, (counts.get(v) ?? 0) + 1);
    for (const [x, f] of [...counts].sort((a, b) => a[0] - b[0])) rows.push({ x, f, lo: null, hi: null });
  }
  const total = rows.reduce((s, r) => s + r.f, 0);
  if (!(total > 0)) return { error: 'The frequencies add up to 0: there are no data.' };
  const mean = rows.reduce((s, r) => s + r.f * r.x, 0) / total;
  const varr = rows.reduce((s, r) => s + r.f * (r.x - mean) ** 2, 0) / total;
  if (varr <= 1e-12 * Math.max(1, mean * mean)) return { error: 'All the values are equal, so the spread is 0 and skewness and kurtosis are not defined.' };
  return { values: { mode, rows, grouped, origin, given: null } };
}

export function solveMoments(input: MomentsInput): MomentsResult {
  let A: number;
  let raw: number[];
  let n: number | null = null;
  const table: MomentsResult['table'] = [];
  let sums: number[] = [];
  const steps: string[] = [];
  let median: number | null = null;
  if (input.mode === 'moments') {
    A = input.origin!;
    raw = input.given!;
  } else {
    const rows = input.rows;
    A = input.origin ?? rows[Math.floor((rows.length - 1) / 2)]!.x;
    n = rows.reduce((s, r) => s + r.f, 0);
    sums = [0, 0, 0, 0, 0];
    for (const r of rows) {
      const d = r.x - A;
      const fd = [r.f * d, r.f * d ** 2, r.f * d ** 3, r.f * d ** 4];
      table.push({ x: r.x, f: r.f, label: r.lo !== null ? `${S(r.lo)}–${S(r.hi!)}` : S(r.x), d, fd });
      sums[0]! += r.f;
      for (let k = 0; k < 4; k++) sums[k + 1]! += fd[k]!;
    }
    raw = [1, 2, 3, 4].map((k) => sums[k]! / n!);
    steps.push(`Take A = ${S(A)}${input.origin === null ? ' (the middle value)' : ''} and d = x − A. With N = ${S(n)}: μ′1 = Σfd/N = ${S(sums[1]!)}/${S(n)} = ${S(raw[0]!)}, μ′2 = ${S(raw[1]!)}, μ′3 = ${S(raw[2]!)}, μ′4 = ${S(raw[3]!)}.`);
    // Median: the middle of the ordered data, or L + (N/2 − cf)/f × h for classes.
    if (input.grouped) {
      let cf = 0;
      for (const r of rows) {
        if (cf + r.f >= n / 2 && r.f > 0) {
          median = r.lo! + ((n / 2 - cf) / r.f) * (r.hi! - r.lo!);
          steps.push(`Median class ${S(r.lo!)}–${S(r.hi!)}: median = L + (N/2 − cf)/f × h = ${S(r.lo!)} + (${S(n / 2)} − ${S(cf)})/${S(r.f)} × ${S(r.hi! - r.lo!)} = ${S(median)}.`);
          break;
        }
        cf += r.f;
      }
    } else if (rows.every((r) => Number.isInteger(r.f))) {
      const at = (k: number) => {
        let cf = 0;
        for (const r of rows) {
          cf += r.f;
          if (cf >= k) return r.x;
        }
        return rows.at(-1)!.x;
      };
      median = n % 2 ? at((n + 1) / 2) : (at(n / 2) + at(n / 2 + 1)) / 2;
    }
  }
  const [m1, m2, m3, m4] = raw as [number, number, number, number];
  const mean = A + m1;
  const mu2 = m2 - m1 ** 2;
  const mu3 = m3 - 3 * m2 * m1 + 2 * m1 ** 3;
  const mu4 = m4 - 4 * m3 * m1 + 6 * m2 * m1 ** 2 - 3 * m1 ** 4;
  steps.push(
    `Mean = A + μ′1 = ${S(A)} ${m1 < 0 ? '−' : '+'} ${S(Math.abs(m1))} = ${S(mean)}.`,
    `μ2 = μ′2 − μ′1² = ${S(m2)} − ${S(m1 ** 2)} = ${S(mu2)}.`,
    `μ3 = μ′3 − 3μ′2μ′1 + 2μ′1³ = ${S(m3)} − ${S(3 * m2 * m1)} + ${S(2 * m1 ** 3)} = ${S(mu3)}.`.replace('+ −', '− ').replace('− −', '+ '),
    `μ4 = μ′4 − 4μ′3μ′1 + 6μ′2μ′1² − 3μ′1⁴ = ${S(m4)} − ${S(4 * m3 * m1)} + ${S(6 * m2 * m1 ** 2)} − ${S(3 * m1 ** 4)} = ${S(mu4)}.`.replace('− −', '+ '),
  );
  const sd = Math.sqrt(mu2);
  const beta1 = mu3 ** 2 / mu2 ** 3;
  const beta2 = mu4 / mu2 ** 2;
  const gamma1 = mu3 / mu2 ** 1.5;
  const gamma2 = beta2 - 3;
  const tol = 1e-9;
  const skew = Math.abs(gamma1) < tol ? 'symmetric (no skew)' : gamma1 > 0 ? 'positively skewed (longer right tail)' : 'negatively skewed (longer left tail)';
  const kurt = Math.abs(gamma2) < tol ? 'mesokurtic (β2 = 3, like a normal curve)' : gamma2 > 0 ? 'leptokurtic (β2 > 3: more peaked, heavier tails than normal)' : 'platykurtic (β2 < 3: flatter than normal)';
  const pearson = median === null ? null : (3 * (mean - median)) / sd;
  steps.push(`β1 = μ3²/μ2³ = ${S(beta1)}, γ1 = μ3/σ³ = ${S(gamma1)}. β2 = μ4/μ2² = ${S(beta2)}, γ2 = β2 − 3 = ${S(gamma2)}.`);
  if (pearson !== null) steps.push(`Karl Pearson: Sk = 3(mean − median)/σ = 3(${S(mean)} − ${S(median!)})/${S(sd)} = ${S(pearson)}.`);
  const answer = `Mean ${S(mean)}, variance μ2 = ${S(mu2)}, μ3 = ${S(mu3)}, μ4 = ${S(mu4)}; β1 = ${S(beta1)}, β2 = ${S(beta2)}. The distribution is ${skew.replace(/ \(.*\)$/, '')} and ${kurt.replace(/ \(.*\)$/, '')}.`;
  return { input, A, n, table, sums, raw, mean, central: [0, mu2, mu3, mu4], sd, beta1, beta2, gamma1, gamma2, median, pearson, skew, kurt, steps, answer };
}
