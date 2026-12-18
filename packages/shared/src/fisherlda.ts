/**
 * Fisher's linear discriminant for two classes of 2-D points, by hand-sized arithmetic:
 *  1. class means mA and mB;
 *  2. scatter matrices SA = Σ (x − mA)(x − mA)ᵀ and SB likewise (sums, not divided by n);
 *  3. within-class scatter Sw = SA + SB;
 *  4. Fisher's direction w = Sw⁻¹ (mA − mB), shown as a unit vector with a positive x part;
 *  5. every point projected onto w, the threshold halfway between the projected means
 *     (equal priors), and the largest Fisher ratio J = (mA − mB)ᵀ Sw⁻¹ (mA − mB).
 * Deterministic, no AI.
 */

export const LDA_LIMITS = { minPoints: 2, maxPoints: 20, maxAbs: 1e6 } as const;

export interface LdaInput {
  a: [number, number][];
  b: [number, number][];
  /** An optional new point to classify. */
  test: [number, number] | null;
}

export interface LdaRow {
  cls: 'A' | 'B';
  x: number;
  y: number;
  /** Projection onto the unit direction. */
  score: number;
  predicted: 'A' | 'B';
}

export interface LdaResult {
  input: LdaInput;
  meanA: [number, number];
  meanB: [number, number];
  sA: [number, number, number];
  sB: [number, number, number];
  /** Within-class scatter as [s11, s12, s22]. */
  sw: [number, number, number];
  det: number;
  /** Sw⁻¹ (mA − mB), not normalised. */
  w: [number, number];
  /** Unit direction, x part positive (or y positive when x is 0). */
  unit: [number, number];
  /** Angle of the direction above the x axis, 0° to 180°. */
  angle: number;
  /** Projected means and the halfway threshold. */
  projA: number;
  projB: number;
  threshold: number;
  /** Which class has the larger projected mean. */
  upper: 'A' | 'B';
  /** Fisher's criterion at its maximum: (mA − mB)ᵀ Sw⁻¹ (mA − mB). */
  J: number;
  rows: LdaRow[];
  wrong: number;
  test: { score: number; predicted: 'A' | 'B' } | null;
  lines: string[];
  answer: string;
}

export const ldaSig = (x: number) => {
  const v = Number(x.toPrecision(4));
  return (Object.is(v, -0) || Math.abs(v) < 1e-12 ? 0 : v).toString().replace('-', '−');
};

function parsePoints(text: string, name: string): { points?: [number, number][]; error?: string } {
  const parts = text
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length < LDA_LIMITS.minPoints) return { error: `Class ${name} needs at least ${LDA_LIMITS.minPoints} points as x, y separated by semicolons, such as 1, 2; 3, 3.` };
  if (parts.length > LDA_LIMITS.maxPoints) return { error: `Use at most ${LDA_LIMITS.maxPoints} points in each class.` };
  const points: [number, number][] = [];
  for (const [i, p] of parts.entries()) {
    const nums = p.split(/[\s,]+/).filter(Boolean);
    if (nums.length !== 2) return { error: `Class ${name}, point ${i + 1} ("${p}") needs exactly two numbers, x and y.` };
    const x = Number(nums[0]!.replace('−', '-'));
    const y = Number(nums[1]!.replace('−', '-'));
    if (!Number.isFinite(x) || !Number.isFinite(y)) return { error: `Class ${name}, point ${i + 1} ("${p}") is not a pair of numbers.` };
    if (Math.abs(x) > LDA_LIMITS.maxAbs || Math.abs(y) > LDA_LIMITS.maxAbs) return { error: 'Keep coordinates between −1,000,000 and 1,000,000.' };
    points.push([x, y]);
  }
  return { points };
}

const mean = (ps: [number, number][]): [number, number] => [ps.reduce((s, p) => s + p[0], 0) / ps.length, ps.reduce((s, p) => s + p[1], 0) / ps.length];

function scatter(ps: [number, number][], m: [number, number]): [number, number, number] {
  let a = 0;
  let b = 0;
  let d = 0;
  for (const p of ps) {
    const u = p[0] - m[0];
    const v = p[1] - m[1];
    a += u * u;
    b += u * v;
    d += v * v;
  }
  return [a, b, d];
}

export function parseLda(aText: string, bText: string, testText: string): { values?: LdaInput; error?: string } {
  const pa = parsePoints(aText, 'A');
  if (!pa.points) return { error: pa.error };
  const pb = parsePoints(bText, 'B');
  if (!pb.points) return { error: pb.error };
  let test: [number, number] | null = null;
  if (testText.trim()) {
    const nums = testText.trim().split(/[\s,]+/).filter(Boolean);
    const x = Number((nums[0] ?? '').replace('−', '-'));
    const y = Number((nums[1] ?? '').replace('−', '-'));
    if (nums.length !== 2 || !Number.isFinite(x) || !Number.isFinite(y)) return { error: 'Type the new point as two numbers, x, y, or leave it empty.' };
    if (Math.abs(x) > LDA_LIMITS.maxAbs || Math.abs(y) > LDA_LIMITS.maxAbs) return { error: 'Keep coordinates between −1,000,000 and 1,000,000.' };
    test = [x, y];
  }
  const a = pa.points;
  const b = pb.points;
  const ma = mean(a);
  const mb = mean(b);
  const scale = Math.max(1, ...[...a, ...b].map((p) => Math.max(Math.abs(p[0]), Math.abs(p[1]))));
  if (Math.hypot(ma[0] - mb[0], ma[1] - mb[1]) <= 1e-12 * scale) return { error: 'The two class means are the same point, so no direction separates them.' };
  const sa = scatter(a, ma);
  const sb = scatter(b, mb);
  const s11 = sa[0] + sb[0];
  const s12 = sa[1] + sb[1];
  const s22 = sa[2] + sb[2];
  const det = s11 * s22 - s12 * s12;
  if (det <= 1e-10 * Math.max(s11 * s22, 1e-300) || s11 + s22 <= 1e-20 * scale * scale)
    return { error: 'The within-class scatter matrix Sw is singular (every point of both classes lies on one straight line in the same direction), so it has no inverse. Add a point off that line.' };
  return { values: { a, b, test } };
}

export function solveLda(input: LdaInput): LdaResult {
  const { a, b, test } = input;
  const ma = mean(a);
  const mb = mean(b);
  const sA = scatter(a, ma);
  const sB = scatter(b, mb);
  const s11 = sA[0] + sB[0];
  const s12 = sA[1] + sB[1];
  const s22 = sA[2] + sB[2];
  const det = s11 * s22 - s12 * s12;
  const dx = ma[0] - mb[0];
  const dy = ma[1] - mb[1];
  const w: [number, number] = [(s22 * dx - s12 * dy) / det, (-s12 * dx + s11 * dy) / det];
  const n = Math.hypot(w[0], w[1]);
  let ux = w[0] / n;
  let uy = w[1] / n;
  if (ux < -1e-12 || (Math.abs(ux) <= 1e-12 && uy < 0)) {
    ux = -ux;
    uy = -uy;
  }
  ux += 0;
  uy += 0;
  const unit: [number, number] = [ux, uy];
  const angle = ((Math.atan2(uy, ux) * 180) / Math.PI + 180) % 180;
  const proj = (p: [number, number]) => p[0] * ux + p[1] * uy;
  const projA = proj(ma);
  const projB = proj(mb);
  const threshold = (projA + projB) / 2;
  const upper: 'A' | 'B' = projA > projB ? 'A' : 'B';
  const lower: 'A' | 'B' = upper === 'A' ? 'B' : 'A';
  const classify = (s: number): 'A' | 'B' => (s > threshold ? upper : s < threshold ? lower : upper);
  const J = dx * w[0] + dy * w[1];
  const rows: LdaRow[] = [
    ...a.map((p) => ({ cls: 'A' as const, x: p[0], y: p[1], score: proj(p), predicted: classify(proj(p)) })),
    ...b.map((p) => ({ cls: 'B' as const, x: p[0], y: p[1], score: proj(p), predicted: classify(proj(p)) })),
  ];
  const wrong = rows.filter((r) => r.cls !== r.predicted).length;
  const t = test ? { score: proj(test), predicted: classify(proj(test)) } : null;
  const s = ldaSig;
  const vec = (v: [number, number]) => `(${s(v[0])}, ${s(v[1])})`;
  const mat = (m: [number, number, number]) => `[[${s(m[0])}, ${s(m[1])}], [${s(m[1])}, ${s(m[2])}]]`;
  const total = rows.length;
  const lines = [
    `Means: mA = ${vec(ma)} from ${a.length} points, mB = ${vec(mb)} from ${b.length} points; mA − mB = ${vec([dx, dy])}.`,
    `Scatter matrices Σ (x − m)(x − m)ᵀ: SA = ${mat(sA)}, SB = ${mat(sB)}.`,
    `Within-class scatter Sw = SA + SB = ${mat([s11, s12, s22])}, determinant ${s(det)}.`,
    `w = Sw⁻¹ (mA − mB) = (1/${s(det)}) [[${s(s22)}, ${s(-s12)}], [${s(-s12)}, ${s(s11)}]] ${vec([dx, dy])} = ${vec(w)}.`,
    `Unit direction ${vec(unit)}, ${s(angle)}° above the x axis. Projected means: A ${s(projA)}, B ${s(projB)}; threshold halfway = ${s(threshold)}.`,
    `Fisher ratio J = (mA − mB)ᵀ Sw⁻¹ (mA − mB) = ${s(J)}: no other direction separates the projected means better relative to the spread inside each class.`,
  ];
  const testText = t && test ? ` The new point ${vec(test)} scores ${s(t.score)}, so it is class ${t.predicted}.` : '';
  const answer = `Project onto ${vec(unit)}: a score above ${s(threshold)} means class ${upper}, below means class ${lower}; ${total - wrong} of ${total} training points are classified correctly.${testText}`;
  return { input, meanA: ma, meanB: mb, sA, sB, sw: [s11, s12, s22], det, w, unit, angle, projA, projB, threshold, upper, J, rows, wrong, test: t, lines, answer };
}
