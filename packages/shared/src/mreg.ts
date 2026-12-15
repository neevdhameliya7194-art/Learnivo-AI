/**
 * Multiple linear regression with two predictors, y = b0 + b1·x1 + b2·x2, by least squares.
 * The normal equations come from the table of sums; they are solved through the centred sums
 * S11 = Σ(x1 − x̄1)², S22, S12, S1y and S2y, which gives the same answer more accurately:
 *   b1 = (S1y·S22 − S2y·S12) / D,  b2 = (S2y·S11 − S1y·S12) / D,  D = S11·S22 − S12²,
 *   b0 = ȳ − b1·x̄1 − b2·x̄2.
 * Then fitted values, residuals, SSE, SST, R², adjusted R² and the standard error of estimate
 * s = √(SSE / (n − 3)), and an optional prediction. Deterministic, no AI.
 */

export const MREG_LIMITS = { minPoints: 4, maxPoints: 20 } as const;

export interface MregInput {
  x1: number[];
  x2: number[];
  y: number[];
  /** Optional point (x1, x2) to predict at. */
  at: [number, number] | null;
}

export interface MregRow {
  x1: number;
  x2: number;
  y: number;
  fit: number;
  residual: number;
}

export interface MregResult {
  input: MregInput;
  n: number;
  sums: { x1: number; x2: number; y: number; x1x1: number; x2x2: number; x1x2: number; x1y: number; x2y: number };
  b0: number;
  b1: number;
  b2: number;
  rows: MregRow[];
  sse: number;
  sst: number;
  r2: number;
  adjR2: number;
  se: number;
  /** Simple correlation of each predictor with y, and between the predictors. */
  r1y: number;
  r2y: number;
  r12: number;
  predicted: number | null;
  equation: string;
  normal: string[];
  steps: string[];
  answer: string;
}

export const MREG_EXAMPLES = [
  { label: 'Sales from TV and radio ads', x1: '2 3 5 6 8 9', x2: '1 2 2 4 3 5', y: '8 11 14 18 20 24', at: '7, 3' },
  { label: 'Exact plane', x1: '1 2 3 4 5', x2: '6 2 8 4 10', y: '15 15 20 20 25', at: '' },
  { label: 'Marks from hours studied and slept', x1: '2 4 5 7 8 10 11', x2: '8 7 6 7 5 6 4', y: '48 56 59 68 69 79 80', at: '9, 6' },
];

/** Four significant figures with a real minus sign. */
export function showMreg(v: number): string {
  const n = Number(v.toPrecision(4));
  if (Object.is(n, -0) || n === 0) return '0';
  return String(n).replace('-', '−');
}

function parseList(text: string, name: string): { v?: number[]; error?: string } {
  const parts = text
    .replace(/[−–]/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (!parts.length) return { error: `Type the ${name} values, separated by spaces or commas.` };
  const v = parts.map(Number);
  const bad = parts.find((p, i) => !Number.isFinite(v[i]!) || !/^-?(\d+\.?\d*|\.\d+)(e-?\d+)?$/i.test(p));
  if (bad !== undefined) return { error: `"${bad}" in the ${name} values is not a number.` };
  return { v };
}

const mean = (v: number[]) => v.reduce((a, b) => a + b, 0) / v.length;
const sxy = (a: number[], b: number[]) => {
  const ma = mean(a);
  const mb = mean(b);
  return a.reduce((s, x, i) => s + (x - ma) * (b[i]! - mb), 0);
};

export function parseMreg(x1Text: string, x2Text: string, yText: string, atText: string): { values?: MregInput; error?: string } {
  const a = parseList(x1Text, 'x₁');
  if (a.error) return { error: a.error };
  const b = parseList(x2Text, 'x₂');
  if (b.error) return { error: b.error };
  const c = parseList(yText, 'y');
  if (c.error) return { error: c.error };
  const [x1, x2, y] = [a.v!, b.v!, c.v!];
  if (x1.length !== x2.length || x1.length !== y.length) return { error: `x₁, x₂ and y need the same number of values (now ${x1.length}, ${x2.length} and ${y.length}).` };
  const n = x1.length;
  if (n < MREG_LIMITS.minPoints) return { error: `Give at least ${MREG_LIMITS.minPoints} data points: three coefficients are fitted, and the error needs at least one more point.` };
  if (n > MREG_LIMITS.maxPoints) return { error: `Use at most ${MREG_LIMITS.maxPoints} data points.` };
  const s11 = sxy(x1, x1);
  const s22 = sxy(x2, x2);
  const s12 = sxy(x1, x2);
  if (s11 === 0) return { error: 'All x₁ values are equal, so the effect of x₁ cannot be told apart from the constant b₀.' };
  if (s22 === 0) return { error: 'All x₂ values are equal, so the effect of x₂ cannot be told apart from the constant b₀.' };
  if (s11 * s22 - s12 * s12 <= 1e-10 * s11 * s22) return { error: 'x₁ and x₂ are collinear (x₂ is an exact straight-line function of x₁), so the normal equations have no unique solution.' };
  if (sxy(y, y) === 0) return { error: 'All y values are equal, so there is no variation for x₁ and x₂ to explain.' };
  let at: [number, number] | null = null;
  if (atText.trim()) {
    const p = atText
      .replace(/[−–]/g, '-')
      .replace(/[()]/g, ' ')
      .split(/[\s,;]+/)
      .filter(Boolean);
    const v = p.map(Number);
    if (p.length !== 2 || v.some((x) => !Number.isFinite(x))) return { error: 'Type the point to predict at as two numbers, x₁ and x₂, such as 7, 3 (or leave it empty).' };
    at = [v[0]!, v[1]!];
  }
  return { values: { x1, x2, y, at } };
}

const term = (b: number, name: string, bare = true) => `${b < 0 ? '−' : '+'} ${bare && showMreg(Math.abs(b)) === '1' ? '' : showMreg(Math.abs(b))}${name}`;

export function solveMreg(input: MregInput): MregResult {
  const { x1, x2, y, at } = input;
  const n = y.length;
  const sum = (f: (i: number) => number) => y.reduce((s, _, i) => s + f(i), 0);
  const sums = {
    x1: sum((i) => x1[i]!),
    x2: sum((i) => x2[i]!),
    y: sum((i) => y[i]!),
    x1x1: sum((i) => x1[i]! * x1[i]!),
    x2x2: sum((i) => x2[i]! * x2[i]!),
    x1x2: sum((i) => x1[i]! * x2[i]!),
    x1y: sum((i) => x1[i]! * y[i]!),
    x2y: sum((i) => x2[i]! * y[i]!),
  };
  const s11 = sxy(x1, x1);
  const s22 = sxy(x2, x2);
  const s12 = sxy(x1, x2);
  const s1y = sxy(x1, y);
  const s2y = sxy(x2, y);
  const syy = sxy(y, y);
  const d = s11 * s22 - s12 * s12;
  const b1 = (s1y * s22 - s2y * s12) / d;
  const b2 = (s2y * s11 - s1y * s12) / d;
  const b0 = mean(y) - b1 * mean(x1) - b2 * mean(x2);
  const rows = y.map((yy, i) => {
    const fit = b0 + b1 * x1[i]! + b2 * x2[i]!;
    // Rounding noise from an exact fit is shown as 0.
    const residual = Math.abs(yy - fit) < 1e-9 * (Math.abs(yy) + 1) ? 0 : yy - fit;
    return { x1: x1[i]!, x2: x2[i]!, y: yy, fit, residual };
  });
  const sse = rows.reduce((s, r) => s + r.residual ** 2, 0);
  const sst = syy;
  const r2 = Math.min(1, Math.max(0, 1 - sse / sst));
  const adjR2 = 1 - ((1 - r2) * (n - 1)) / (n - 3);
  const se = Math.sqrt(sse / (n - 3));
  const r1y = s1y / Math.sqrt(s11 * syy);
  const r2y = s2y / Math.sqrt(s22 * syy);
  const r12 = s12 / Math.sqrt(s11 * s22);
  const predicted = at ? b0 + b1 * at[0] + b2 * at[1] : null;
  const equation = `ŷ = ${showMreg(b0)} ${term(b1, 'x₁')} ${term(b2, 'x₂')}`;
  const v = (x: number) => showMreg(x);
  const normal = [
    `Σy = n·b₀ + b₁Σx₁ + b₂Σx₂:  ${v(sums.y)} = ${n}b₀ + ${v(sums.x1)}b₁ + ${v(sums.x2)}b₂`,
    `Σx₁y = b₀Σx₁ + b₁Σx₁² + b₂Σx₁x₂:  ${v(sums.x1y)} = ${v(sums.x1)}b₀ + ${v(sums.x1x1)}b₁ + ${v(sums.x1x2)}b₂`,
    `Σx₂y = b₀Σx₂ + b₁Σx₁x₂ + b₂Σx₂²:  ${v(sums.x2y)} = ${v(sums.x2)}b₀ + ${v(sums.x1x2)}b₁ + ${v(sums.x2x2)}b₂`,
  ];
  const steps = [
    `Sums over n = ${n} points: Σx₁ = ${v(sums.x1)}, Σx₂ = ${v(sums.x2)}, Σy = ${v(sums.y)}, Σx₁² = ${v(sums.x1x1)}, Σx₂² = ${v(sums.x2x2)}, Σx₁x₂ = ${v(sums.x1x2)}, Σx₁y = ${v(sums.x1y)}, Σx₂y = ${v(sums.x2y)}.`,
    `Centred sums: S₁₁ = ${v(s11)}, S₂₂ = ${v(s22)}, S₁₂ = ${v(s12)}, S₁y = ${v(s1y)}, S₂y = ${v(s2y)}; D = S₁₁S₂₂ − S₁₂² = ${v(d)}.`,
    `b₁ = (S₁y·S₂₂ − S₂y·S₁₂) / D = ${v(b1)};  b₂ = (S₂y·S₁₁ − S₁y·S₁₂) / D = ${v(b2)}.`,
    `b₀ = ȳ − b₁x̄₁ − b₂x̄₂ = ${v(mean(y))} − (${v(b1)})(${v(mean(x1))}) − (${v(b2)})(${v(mean(x2))}) = ${v(b0)}.`,
    `SSE = Σ(y − ŷ)² = ${v(sse)}, SST = Σ(y − ȳ)² = ${v(sst)}, R² = 1 − SSE/SST = ${v(r2)}.`,
    `Adjusted R² = 1 − (1 − R²)(n − 1)/(n − 3) = ${v(adjR2)}; standard error s = √(SSE/(n − 3)) = ${v(se)}.`,
  ];
  if (at && predicted !== null) steps.push(`At x₁ = ${v(at[0])}, x₂ = ${v(at[1])}: ŷ = ${v(b0)} ${term(b1, `(${v(at[0])})`, false)} ${term(b2, `(${v(at[1])})`, false)} = ${v(predicted)}.`);
  const answer = `${equation}, R² = ${v(r2)}${at && predicted !== null ? `. At x₁ = ${v(at[0])}, x₂ = ${v(at[1])}: ŷ = ${v(predicted)}` : ''}.`;
  return { input, n, sums, b0, b1, b2, rows, sse, sst, r2, adjR2, se, r1y, r2y, r12, predicted, equation, normal, steps, answer };
}
