/**
 * How sensitive is A x = b (two equations) to errors in b? With the largest-entry norm for vectors
 * and the largest row sum for matrices, κ = ‖A‖·‖A⁻¹‖ and
 *   ‖Δx‖ / ‖x‖ ≤ κ · ‖Δb‖ / ‖b‖.
 * Each right-hand side may be off by up to p% of the larger one. Because Δx = A⁻¹Δb is linear, the
 * possible solutions fill a parallelogram whose corners come from the four combinations of signs,
 * and the worst case is at a corner. Deterministic, no AI.
 */

export const CONDNUM_LIMITS = { value: 1000, percent: [0.001, 20] } as const;
type Pair = [number, number];

export interface CondNumInput {
  a: [Pair, Pair];
  b: Pair;
  percent: number;
}

export interface CondNumFields {
  a11: string;
  a12: string;
  b1: string;
  a21: string;
  a22: string;
  b2: string;
  percent: string;
}

export interface CondNumResult {
  input: CondNumInput;
  det: number;
  inverse: [Pair, Pair];
  norm: number;
  inverseNorm: number;
  kappa: number;
  x: Pair;
  /** Largest error of a right-hand side. */
  delta: number;
  /** Corners of the region of possible solutions, in order round it. */
  corners: Pair[];
  /** The corner that is furthest off, and by how much (percent of the largest unknown). */
  worst: Pair;
  worstPercent: number;
  /** What the condition number allows, percent. */
  bound: number;
  digits: number;
  /** Angle between the two lines, degrees. */
  angle: number;
  answer: string;
}

export const CONDNUM_EXAMPLES: { label: string; fields: CondNumFields }[] = [
  { label: 'Nearly parallel', fields: { a11: '1', a12: '1', b1: '2', a21: '1', a22: '1.05', b2: '2.05', percent: '1' } },
  { label: 'Safe pair', fields: { a11: '2', a12: '1', b1: '5', a21: '1', a22: '-2', b2: '-5', percent: '1' } },
  { label: 'Small determinant', fields: { a11: '0.02', a12: '0.01', b1: '0.05', a21: '0.01', a22: '-0.02', b2: '-0.05', percent: '1' } },
];

export function fmtCondNum(v: number): string {
  const s = Number(v.toPrecision(4));
  return String(Math.abs(s) < 1e-12 ? 0 : s).replace(/-/g, '−');
}

const KEYS: [keyof CondNumFields, string][] = [['a11', 'first number of equation 1'], ['a12', 'second number of equation 1'], ['b1', 'right side of equation 1'], ['a21', 'first number of equation 2'], ['a22', 'second number of equation 2'], ['b2', 'right side of equation 2']];

export function parseCondNum(f: CondNumFields): { values?: CondNumInput; error?: string } {
  const num = (s: string) => {
    const t = s.trim().replace('−', '-');
    return /^-?\d*\.?\d+$/.test(t) ? Number(t) : NaN;
  };
  const v: number[] = [];
  for (const [key, name] of KEYS) {
    const x = num(f[key]);
    if (!(Math.abs(x) <= CONDNUM_LIMITS.value)) return { error: `The ${name} must be a number from −${CONDNUM_LIMITS.value} to ${CONDNUM_LIMITS.value}.` };
    v.push(x);
  }
  const percent = num(f.percent);
  const [lo, hi] = CONDNUM_LIMITS.percent;
  if (!(percent >= lo && percent <= hi)) return { error: `The error must be a number from ${lo} to ${hi} %.` };
  const [p, q, b1, r, s, b2] = v as [number, number, number, number, number, number];
  if (!b1 && !b2) return { error: 'At least one right side must not be 0.' };
  if ((!p && !q) || (!r && !s)) return { error: 'Each equation needs at least one unknown.' };
  // Relative test, so that small numbers are not mistaken for parallel lines.
  if (Math.abs(p * s - q * r) <= 1e-9 * Math.hypot(p, q) * Math.hypot(r, s)) return { error: 'The two lines are parallel: there is no single solution.' };
  return { values: { a: [[p, q], [r, s]], b: [b1, b2], percent } };
}

export function solveCondNum(input: CondNumInput): CondNumResult {
  const { a, b, percent } = input;
  const [[p, q], [r, s]] = a;
  const det = p * s - q * r;
  const inverse: [Pair, Pair] = [[s / det, -q / det], [-r / det, p / det]];
  const rowSum = (m: [Pair, Pair]) => Math.max(...m.map(([u, v]) => Math.abs(u) + Math.abs(v)));
  const times = ([u, v]: Pair): Pair => [inverse[0][0] * u + inverse[0][1] * v, inverse[1][0] * u + inverse[1][1] * v];
  const size = (v: Pair) => Math.max(Math.abs(v[0]), Math.abs(v[1]));
  const [norm, inverseNorm] = [rowSum(a), rowSum(inverse)];
  const kappa = norm * inverseNorm;
  const x = times(b);
  const delta = (percent / 100) * size(b);
  const corners = ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).map(([u, v]): Pair => times([b[0] + u * delta, b[1] + v * delta]));
  const off = (c: Pair) => size([c[0] - x[0], c[1] - x[1]]);
  const worst = corners.reduce((m, c) => (off(c) > off(m) + 1e-12 * size(x) ? c : m));
  const worstPercent = (100 * off(worst)) / size(x);
  const cos = Math.abs(p * r + q * s) / (Math.hypot(p, q) * Math.hypot(r, s));
  const f = fmtCondNum;
  const answer = `x = ${f(x[0])}, y = ${f(x[1])}. The condition number is ${f(kappa)}: an error of ${f(percent)} % on the right can change the solution by ${f(worstPercent)} %.`;
  return {
    input, det, inverse, norm, inverseNorm, kappa, x, delta, corners, worst, worstPercent, bound: kappa * percent,
    digits: Math.log10(kappa), angle: (Math.acos(Math.min(1, cos)) * 180) / Math.PI, answer,
  };
}
