/**
 * Hard-margin linear support vector machine in two dimensions: the line w·x + b = 0 that separates
 * class +1 from class −1 with the widest gap.
 *   For a unit direction u the best gap is min over +1 of u·x minus max over −1 of u·x. In 2D the best
 *   direction either joins one point of each class (two support vectors) or is at right angles to a
 *   line through two points of one class (three or more), so trying every such direction is exact.
 *   Scaling w so the support vectors sit on w·x + b = ±1 gives margin width 2/‖w‖.
 * Deterministic, no AI.
 */

export const SVM_LIMITS = { maxPoints: 12, maxAbs: 1000 } as const;

export interface SvmInput {
  pos: [number, number][];
  neg: [number, number][];
  test: [number, number] | null;
}

export interface SvmRow {
  cls: 1 | -1;
  x: number;
  y: number;
  /** w·x + b and y·(w·x + b). */
  f: number;
  margin: number;
  support: boolean;
}

export interface SvmResult {
  input: SvmInput;
  w: [number, number];
  b: number;
  norm: number;
  /** Width between the two gutters, 2/‖w‖. */
  width: number;
  rows: SvmRow[];
  supports: SvmRow[];
  /** Directions tried and how many separated the classes. */
  tried: number;
  separating: number;
  testF: number | null;
  testClass: 1 | -1 | 0 | null;
  testDistance: number | null;
  equation: string;
  lines: string[];
  answer: string;
}

export const SVM_EXAMPLES = [
  { label: 'Boundary x = 2', pos: '3, 1; 3, −1; 6, 1; 6, −1', neg: '1, 0; 0, 1; 0, −1; −1, 0', test: '2.5, 4' },
  { label: 'Diagonal gap', pos: '4, 4; 5, 6; 6, 5', neg: '1, 1; 2, 0; 0, 2', test: '3, 3' },
  { label: 'Tilted boundary', pos: '2, 3; 3, 5; 4, 4', neg: '5, 1; 6, 2; 7, 0', test: '7, 3' },
];

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showSvm = s4;

function parsePoints(text: string, cls: string): { points?: [number, number][]; error?: string } {
  const groups = text
    .replace(/[−–]/g, '-')
    .split(/[;\n]+/)
    .map((g) => g.trim())
    .filter(Boolean);
  if (!groups.length) return { error: `Type at least one point for class ${cls}, as x, y; x, y.` };
  if (groups.length > SVM_LIMITS.maxPoints) return { error: `Use at most ${SVM_LIMITS.maxPoints} points in class ${cls}.` };
  const points: [number, number][] = [];
  for (const g of groups) {
    const nums = g.split(/[\s,]+/).filter(Boolean);
    const x = Number(nums[0]);
    const y = Number(nums[1]);
    if (nums.length !== 2 || !Number.isFinite(x) || !Number.isFinite(y)) return { error: `Class ${cls}: “${g}” is not a point x, y.` };
    if (Math.abs(x) > SVM_LIMITS.maxAbs || Math.abs(y) > SVM_LIMITS.maxAbs) return { error: `Keep coordinates between −${SVM_LIMITS.maxAbs} and ${SVM_LIMITS.maxAbs}.` };
    points.push([x, y]);
  }
  return { points };
}

/** Gap along unit u: min over +1 of u·x minus max over −1 of u·x, with both ends. */
function gapAlong(u: [number, number], pos: [number, number][], neg: [number, number][]) {
  const lo = Math.min(...pos.map((p) => u[0] * p[0] + u[1] * p[1]));
  const hi = Math.max(...neg.map((p) => u[0] * p[0] + u[1] * p[1]));
  return { gap: lo - hi, lo, hi };
}

function candidates(pos: [number, number][], neg: [number, number][]): [number, number][] {
  const out: [number, number][] = [];
  const add = (dx: number, dy: number) => {
    const n = Math.hypot(dx, dy);
    if (n > 1e-12) out.push([dx / n, dy / n]);
  };
  for (const p of pos) for (const q of neg) add(p[0] - q[0], p[1] - q[1]);
  for (const set of [pos, neg])
    for (let i = 0; i < set.length; i++)
      for (let j = i + 1; j < set.length; j++) {
        const dx = set[j]![0] - set[i]![0];
        const dy = set[j]![1] - set[i]![1];
        add(-dy, dx);
        add(dy, -dx);
      }
  return out;
}

export function parseSvm(posText: string, negText: string, testText: string): { values?: SvmInput; error?: string } {
  const p = parsePoints(posText, '+1');
  if (!p.points) return { error: p.error };
  const n = parsePoints(negText, '−1');
  if (!n.points) return { error: n.error };
  let test: [number, number] | null = null;
  if (testText.trim()) {
    const nums = testText.replace(/[−–]/g, '-').trim().split(/[\s,]+/).filter(Boolean);
    const x = Number(nums[0]);
    const y = Number(nums[1]);
    if (nums.length !== 2 || !Number.isFinite(x) || !Number.isFinite(y)) return { error: 'Type the new point as two numbers, x, y, or leave it empty.' };
    if (Math.abs(x) > SVM_LIMITS.maxAbs || Math.abs(y) > SVM_LIMITS.maxAbs) return { error: `Keep coordinates between −${SVM_LIMITS.maxAbs} and ${SVM_LIMITS.maxAbs}.` };
    test = [x, y];
  }
  const best = Math.max(...candidates(p.points, n.points).map((u) => gapAlong(u, p.points!, n.points!).gap), -Infinity);
  if (!(best > 1e-9)) return { error: 'No straight line separates the two classes, so a hard-margin SVM has no answer. Move a point (a soft margin or a kernel would be needed).' };
  return { values: { pos: p.points, neg: n.points, test } };
}

export function solveSvm(input: SvmInput): SvmResult {
  const { pos, neg, test } = input;
  const cands = candidates(pos, neg);
  let best = { u: cands[0]!, gap: -Infinity, lo: 0, hi: 0 };
  let separating = 0;
  for (const u of cands) {
    const g = gapAlong(u, pos, neg);
    if (g.gap > 1e-9) separating++;
    if (g.gap > best.gap + 1e-12) best = { u, ...g };
  }
  const scale = 2 / best.gap;
  const w: [number, number] = [best.u[0] * scale, best.u[1] * scale];
  const b = (-(best.lo + best.hi) / 2) * scale;
  const clean = (x: number) => (Math.abs(x) < 1e-12 ? 0 : x);
  w[0] = clean(w[0]);
  w[1] = clean(w[1]);
  const norm = Math.hypot(w[0], w[1]);
  const width = 2 / norm;
  const row = (pt: [number, number], cls: 1 | -1): SvmRow => {
    const f = w[0] * pt[0] + w[1] * pt[1] + b;
    const margin = cls * f;
    return { cls, x: pt[0], y: pt[1], f, margin, support: Math.abs(margin - 1) < 1e-7 };
  };
  const rows = [...pos.map((pt) => row(pt, 1)), ...neg.map((pt) => row(pt, -1))];
  const supports = rows.filter((r) => r.support);
  const testF = test ? w[0] * test[0] + w[1] * test[1] + b : null;
  const testClass = testF === null ? null : Math.abs(testF) < 1e-9 ? 0 : testF > 0 ? 1 : -1;
  const testDistance = testF === null ? null : Math.abs(testF) / norm;
  const term = (c: number, v: string, first: boolean) => {
    if (Math.abs(c) < 5e-10) return '';
    const mag = s4(Math.abs(c));
    const body = v ? `${mag === '1' ? '' : mag}${v}` : mag;
    return first ? `${c < 0 ? '−' : ''}${body}` : ` ${c < 0 ? '−' : '+'} ${body}`;
  };
  let lhs = term(w[0], 'x', true);
  lhs += term(w[1], 'y', lhs === '');
  lhs += term(b, '', lhs === '');
  const equation = `${lhs || '0'} = 0`;
  const pt = (r: SvmRow) => `${r.cls === 1 ? '+' : '−'}(${s4(r.x)}, ${s4(r.y)})`;
  const lines = [
    `Tried ${cands.length} directions (each +1 point minus each −1 point, and at right angles to each pair within a class); ${separating} separate the classes`,
    `Widest: unit direction u = (${s4(best.u[0])}, ${s4(best.u[1])}); closest +1 point at u·x = ${s4(best.lo)}, closest −1 point at ${s4(best.hi)}, gap ${s4(best.gap)}`,
    `Scale so the support vectors give ±1: w = u × 2/gap = (${s4(w[0])}, ${s4(w[1])}), b = −(${s4(best.lo)} ${best.hi < 0 ? '−' : '+'} ${s4(Math.abs(best.hi))})/2 × 2/gap = ${s4(b)}`,
    `‖w‖ = ${s4(norm)}, margin width 2/‖w‖ = ${s4(width)}; each gutter is ${s4(width / 2)} from the boundary`,
    `Support vectors (y·(w·x + b) = 1): ${supports.map(pt).join(', ')}`,
    `Every point has y·(w·x + b) ≥ 1; the smallest for a non-support vector is ${rows.some((r) => !r.support) ? s4(Math.min(...rows.filter((r) => !r.support).map((r) => r.margin))) : 'none (all are support vectors)'}`,
  ];
  if (test && testF !== null)
    lines.push(`New point (${s4(test[0])}, ${s4(test[1])}): w·x + b = ${s4(testF)}, ${testClass === 0 ? 'it lies on the boundary itself (a tie)' : `so class ${testClass === 1 ? '+1' : '−1'}, ${s4(testDistance!)} from the boundary`}${Math.abs(testF) < 1 && testClass !== 0 ? ' (inside the margin)' : ''}`);
  const answer = `Maximum-margin line ${equation}, margin width ${s4(width)}, with ${supports.length} support vectors: ${supports.map(pt).join(', ')}.`;
  return { input, w, b, norm, width, rows, supports, tried: cands.length, separating, testF, testClass, testDistance, equation, lines, answer };
}
