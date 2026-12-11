/**
 * A discrete random variable from its probability mass function: the check that the
 * probabilities add up to 1, the cumulative distribution, the mean, E[X²], variance and
 * standard deviation, the median and mode, and P(a ≤ X ≤ b). Deterministic, no AI.
 */

export interface RandVarInput {
  /** Values in increasing order. */
  xs: number[];
  ps: number[];
  a: number;
  b: number;
}

export interface RandVarRow {
  x: number;
  p: number;
  /** F(x) = P(X ≤ x). */
  cdf: number;
  xp: number;
  x2p: number;
  inRange: boolean;
}

export interface RandVarResult {
  input: RandVarInput;
  rows: RandVarRow[];
  mean: number;
  ex2: number;
  variance: number;
  sd: number;
  median: number;
  modes: number[];
  pRange: number;
  answer: string;
  lines: string[];
}

/** Four significant figures, "−" for negatives. */
export const showRandVar = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  const text = String(Number(Math.abs(x).toPrecision(4)));
  return x < 0 ? `−${text}` : text;
};

const MAX_VALUES = 12;

const readNumber = (raw: string): number => {
  const t = raw.replace(/−/g, '-');
  if (/^-?(\d+\.?\d*|\.\d+)$/.test(t)) return Number(t);
  const f = /^(-?\d+)\/(\d+)$/.exec(t);
  if (f && Number(f[2]) !== 0) return Number(f[1]) / Number(f[2]);
  return NaN;
};

const split = (text: string) => text.split(/[\s,;]+/).filter(Boolean);

export function parseRandVar(valuesText: string, probsText: string, aText: string, bText: string): { values?: RandVarInput; error?: string } {
  const vs = split(valuesText);
  if (vs.length === 0) return { error: 'Type the values X can take, such as 0 1 2 3.' };
  if (vs.length > MAX_VALUES) return { error: `Use at most ${MAX_VALUES} values.` };
  const xs: number[] = [];
  for (const v of vs) {
    const x = readNumber(v);
    if (Number.isNaN(x) || Math.abs(x) > 1e9) return { error: `"${v}" is not a value: use numbers such as 2, −1 or 0.5.` };
    if (xs.some((y) => Math.abs(y - x) < 1e-12)) return { error: `The value ${v} is listed twice: give each value once.` };
    xs.push(x);
  }
  const qs = split(probsText);
  if (qs.length === 0) return { error: 'Type a probability for each value, such as 0.1 0.3 0.4 0.2 or 1/6.' };
  if (qs.length !== xs.length) return { error: `There are ${xs.length} values but ${qs.length} probabilities: give one probability for each value.` };
  const ps: number[] = [];
  for (const q of qs) {
    const p = readNumber(q);
    if (Number.isNaN(p) || p < 0 || p > 1) return { error: `"${q}" is not a probability: use a number from 0 to 1, or a fraction such as 1/6.` };
    ps.push(p);
  }
  const total = ps.reduce((s, p) => s + p, 0);
  if (Math.abs(total - 1) > 1e-6) return { error: `The probabilities add up to ${showRandVar(total)}, not 1.` };
  const a = readNumber(aText.trim());
  if (aText.trim() === '' || Number.isNaN(a)) return { error: 'Type the lower limit a of P(a ≤ X ≤ b) as a number.' };
  const b = readNumber(bText.trim());
  if (bText.trim() === '' || Number.isNaN(b)) return { error: 'Type the upper limit b of P(a ≤ X ≤ b) as a number.' };
  if (a > b) return { error: 'The lower limit a must not be more than the upper limit b.' };
  const order = xs.map((_, i) => i).sort((i, j) => xs[i]! - xs[j]!);
  return { values: { xs: order.map((i) => xs[i]!), ps: order.map((i) => ps[i]!), a, b } };
}

export function solveRandVar(input: RandVarInput): RandVarResult {
  const { xs, ps, a, b } = input;
  const s = showRandVar;
  let cum = 0;
  const rows: RandVarRow[] = xs.map((x, i) => {
    const p = ps[i]!;
    cum += p;
    return { x, p, cdf: Math.min(cum, 1), xp: x * p, x2p: x * x * p, inRange: x >= a - 1e-12 && x <= b + 1e-12 };
  });
  const mean = rows.reduce((t, r) => t + r.xp, 0);
  const ex2 = rows.reduce((t, r) => t + r.x2p, 0);
  const variance = Math.max(ex2 - mean * mean, 0);
  const sd = Math.sqrt(variance);
  const median = rows.find((r) => r.cdf >= 0.5 - 1e-12)!.x;
  const top = Math.max(...ps);
  const modes = rows.filter((r) => Math.abs(r.p - top) < 1e-12).map((r) => r.x);
  const inside = rows.filter((r) => r.inRange);
  const pRange = inside.reduce((t, r) => t + r.p, 0);
  const sumText = (f: (r: RandVarRow) => string) => rows.map(f).join(' + ');
  const lines = [
    `Check: the probabilities add up to ${sumText((r) => s(r.p))} = 1, and none is negative, so this is a valid PMF.`,
    `Mean: E[X] = Σ x·p(x) = ${sumText((r) => s(r.xp))} = ${s(mean)}`,
    `E[X²] = Σ x²·p(x) = ${sumText((r) => s(r.x2p))} = ${s(ex2)}`,
    `Variance: Var(X) = E[X²] − (E[X])² = ${s(ex2)} − ${mean < 0 ? `(${s(mean)})` : s(mean)}² = ${s(variance)}, so the standard deviation σ = √${s(variance)} = ${s(sd)}`,
    `Median: the smallest x with F(x) ≥ 0.5 is ${s(median)}. Mode: ${modes.map(s).join(', ')} (probability ${s(top)}).`,
    inside.length
      ? `P(${s(a)} ≤ X ≤ ${s(b)}) = ${inside.map((r) => `p(${s(r.x)})`).join(' + ')} = ${inside.map((r) => s(r.p)).join(' + ')} = ${s(pRange)}`
      : `P(${s(a)} ≤ X ≤ ${s(b)}) = 0: no value of X lies in that range.`,
  ];
  return {
    input,
    rows,
    mean,
    ex2,
    variance,
    sd,
    median,
    modes,
    pRange,
    answer: `E[X] = ${s(mean)}, Var(X) = ${s(variance)}, P(${s(a)} ≤ X ≤ ${s(b)}) = ${s(pRange)}`,
    lines,
  };
}
