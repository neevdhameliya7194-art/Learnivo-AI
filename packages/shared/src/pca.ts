/**
 * Principal component analysis of 2-D points, by hand-sized arithmetic:
 *  1. centre the points on their mean;
 *  2. the sample covariance matrix S = [[sxx, sxy], [sxy, syy]] (divide by n − 1), or the
 *     correlation matrix when each axis is first scaled to unit variance;
 *  3. eigenvalues λ = (a + d)/2 ± √(((a − d)/2)² + b²) and unit eigenvectors;
 *  4. PC1 (largest λ) is the direction of greatest spread; scores are the projections onto it;
 *     keeping only PC1 loses (n − 1)·λ2 in total squared distance.
 * Deterministic, no AI.
 */

export const PCA_LIMITS = { minPoints: 3, maxPoints: 30, maxAbs: 1e6 } as const;

export interface PcaInput {
  points: [number, number][];
  /** Scale each axis to unit variance first (PCA on the correlation matrix). */
  standardise: boolean;
}

export interface PcaPoint {
  x: number;
  y: number;
  /** Coordinates after centring (and scaling, if chosen). */
  u: number;
  v: number;
  /** Projection onto PC1 and PC2. */
  score1: number;
  score2: number;
}

export interface PcaResult {
  input: PcaInput;
  mean: [number, number];
  sd: [number, number];
  /** The matrix the eigenvectors come from: covariance or correlation. */
  matrix: [[number, number], [number, number]];
  lambda1: number;
  lambda2: number;
  pc1: [number, number];
  pc2: [number, number];
  /** Share of the total variance along PC1 (0–1). */
  explained1: number;
  /** Angle of PC1 above the x axis, 0° to 180°. */
  angle: number;
  /** True when λ1 = λ2: every direction has the same spread and PC1 is not unique. */
  tie: boolean;
  rows: PcaPoint[];
  /** Total squared distance lost by keeping PC1 only: (n − 1)λ2. */
  lost: number;
  lines: string[];
  answer: string;
}

export const pcaSig = (x: number) => {
  const v = Number(x.toPrecision(4));
  return (Object.is(v, -0) || Math.abs(v) < 1e-12 ? 0 : v).toString().replace('-', '−');
};

/** Makes a unit vector's sign definite: x positive, or y positive when x is 0. */
function orient(v: [number, number]): [number, number] {
  const n = Math.hypot(v[0], v[1]);
  let x = v[0] / n;
  let y = v[1] / n;
  if (x < -1e-12 || (Math.abs(x) <= 1e-12 && y < 0)) {
    x = -x;
    y = -y;
  }
  return [x + 0, y + 0];
}

/** Eigen-decomposition of a symmetric 2 × 2 matrix [[a, b], [b, d]], largest eigenvalue first. */
export function pcaEigen(a: number, b: number, d: number): { l1: number; l2: number; v1: [number, number]; v2: [number, number] } {
  const mid = (a + d) / 2;
  const rad = Math.hypot((a - d) / 2, b);
  const l1 = mid + rad;
  const l2 = mid - rad;
  const scale = Math.max(Math.abs(a), Math.abs(d), Math.abs(b), 1e-300);
  let v1: [number, number];
  if (Math.abs(b) > 1e-12 * scale) v1 = orient(Math.abs(l1 - a) > Math.abs(l1 - d) ? [b, l1 - a] : [l1 - d, b]);
  else v1 = a >= d ? [1, 0] : [0, 1];
  const v2 = orient([-v1[1], v1[0]]);
  return { l1, l2, v1, v2 };
}

export function parsePca(pointsText: string, standardise: boolean): { values?: PcaInput; error?: string } {
  const parts = pointsText
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length < PCA_LIMITS.minPoints) return { error: `Type at least ${PCA_LIMITS.minPoints} points as x, y separated by semicolons, such as 1, 2; 3, 3; 4, 6.` };
  if (parts.length > PCA_LIMITS.maxPoints) return { error: `Use at most ${PCA_LIMITS.maxPoints} points.` };
  const points: [number, number][] = [];
  for (const [i, p] of parts.entries()) {
    const nums = p.split(/[\s,]+/).filter(Boolean);
    if (nums.length !== 2) return { error: `Point ${i + 1} ("${p}") needs exactly two numbers, x and y.` };
    const x = Number(nums[0]);
    const y = Number(nums[1]);
    if (!Number.isFinite(x) || !Number.isFinite(y)) return { error: `Point ${i + 1} ("${p}") is not a pair of numbers.` };
    if (Math.abs(x) > PCA_LIMITS.maxAbs || Math.abs(y) > PCA_LIMITS.maxAbs) return { error: `Keep coordinates between −1,000,000 and 1,000,000.` };
    points.push([x, y]);
  }
  const n = points.length;
  const mx = points.reduce((s, p) => s + p[0], 0) / n;
  const my = points.reduce((s, p) => s + p[1], 0) / n;
  const vx = points.reduce((s, p) => s + (p[0] - mx) ** 2, 0);
  const vy = points.reduce((s, p) => s + (p[1] - my) ** 2, 0);
  const tiny = (v: number, m: number) => v <= 1e-20 * Math.max(1, m * m) * n;
  if (tiny(vx, mx) && tiny(vy, my)) return { error: 'All the points are the same, so there is no spread to analyse.' };
  if (standardise && (tiny(vx, mx) || tiny(vy, my))) return { error: `Every ${tiny(vx, mx) ? 'x' : 'y'} is the same, so that axis cannot be scaled to unit variance. Turn scaling off.` };
  return { values: { points, standardise } };
}

export function solvePca(input: PcaInput): PcaResult {
  const { points, standardise } = input;
  const n = points.length;
  const mx = points.reduce((s, p) => s + p[0], 0) / n;
  const my = points.reduce((s, p) => s + p[1], 0) / n;
  const sx = Math.sqrt(points.reduce((s, p) => s + (p[0] - mx) ** 2, 0) / (n - 1));
  const sy = Math.sqrt(points.reduce((s, p) => s + (p[1] - my) ** 2, 0) / (n - 1));
  const uv = points.map((p) => [(p[0] - mx) / (standardise ? sx : 1), (p[1] - my) / (standardise ? sy : 1)] as [number, number]);
  const a = uv.reduce((s, q) => s + q[0] * q[0], 0) / (n - 1);
  const b = uv.reduce((s, q) => s + q[0] * q[1], 0) / (n - 1);
  const d = uv.reduce((s, q) => s + q[1] * q[1], 0) / (n - 1);
  const { l1, l2: rawL2, v1, v2 } = pcaEigen(a, b, d);
  const l2 = Math.max(0, rawL2);
  const tie = l1 - l2 <= 1e-9 * Math.max(l1, 1e-300);
  const explained1 = l1 / (l1 + l2);
  const angle = ((Math.atan2(v1[1], v1[0]) * 180) / Math.PI + 180) % 180;
  const rows: PcaPoint[] = points.map((p, i) => {
    const [u, v] = uv[i]!;
    return { x: p[0], y: p[1], u, v, score1: u * v1[0] + v * v1[1], score2: u * v2[0] + v * v2[1] };
  });
  const lost = rows.reduce((s, r) => s + r.score2 * r.score2, 0);
  const s = pcaSig;
  const vec = (v: [number, number]) => `(${s(v[0])}, ${s(v[1])})`;
  const name = standardise ? 'correlation' : 'covariance';
  const lines = [
    `Mean = (${s(mx)}, ${s(my)}).${standardise ? ` Standard deviations sx = ${s(sx)}, sy = ${s(sy)}; each axis is divided by its own.` : ''}`,
    `${standardise ? 'Correlation' : 'Covariance'} matrix (÷ n − 1 = ${n - 1}): [[${s(a)}, ${s(b)}], [${s(b)}, ${s(d)}]].`,
    `λ = (${s(a)} + ${s(d)})/2 ± √(((${s(a)} − ${s(d)})/2)² + ${b < 0 ? `(${s(b)})` : s(b)}²) = ${s((a + d) / 2)} ± ${s(Math.hypot((a - d) / 2, b))}, so λ1 = ${s(l1)} and λ2 = ${s(l2)}.`,
    `Check: λ1 + λ2 = ${s(l1 + l2)} = trace, and λ1 × λ2 = ${s(l1 * l2)} = determinant.`,
    `PC1 = ${vec(v1)} at ${s(angle)}° to the x axis; PC2 = ${vec(v2)}, at right angles.`,
    `PC1 keeps λ1 / (λ1 + λ2) = ${s(explained1 * 100)}% of the variance; dropping PC2 loses (n − 1)λ2 = ${s(lost)} in total squared distance.`,
  ];
  const answer = tie
    ? `λ1 = λ2 = ${s(l1)}: the ${name} matrix spreads equally in every direction, so no single principal direction exists.`
    : `PC1 points along ${vec(v1)} and explains ${s(explained1 * 100)}% of the variance (λ1 = ${s(l1)}, λ2 = ${s(l2)}).`;
  return { input, mean: [mx, my], sd: [sx, sy], matrix: [[a, b], [b, d]], lambda1: l1, lambda2: l2, pc1: v1, pc2: v2, explained1, angle, tie, rows, lost, lines, answer };
}
