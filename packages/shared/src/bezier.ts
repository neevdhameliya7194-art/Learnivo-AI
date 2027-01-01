/**
 * Bézier curves by de Casteljau's algorithm.
 *   level 0: the control points P0…Pn;  each next level: (1 − t)·left + t·right of neighbours
 *   the last level is the point B(t); the two points before it give the tangent, B′(t) = n·(R − L)
 *   the first points of all levels control the part before t, the last points the part after t
 *   the same point from the weights C(n, i) t^i (1 − t)^(n − i)
 * Deterministic, no AI.
 */

export const BEZIER_LIMITS = { min: 2, max: 6, coord: 1000 } as const;

export interface BzPoint {
  x: number;
  y: number;
}

export interface BezierInput {
  points: BzPoint[];
  t: number;
}

export interface BezierResult {
  input: BezierInput;
  /** levels[0] are the control points, the last level has one point. */
  levels: BzPoint[][];
  at: BzPoint;
  slope: BzPoint;
  weights: number[];
  left: BzPoint[];
  right: BzPoint[];
  /** One note for each level after the first. */
  notes: string[];
  answer: string;
}

export function showBz(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function showBzPoint(p: BzPoint): string {
  return `(${showBz(p.x)}, ${showBz(p.y)})`;
}

export function parseBezier(pointsText: string, tText: string): { values?: BezierInput; error?: string } {
  const parts = pointsText
    .replace(/−/g, '-')
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length < BEZIER_LIMITS.min) return { error: 'Type at least two control points, such as 0,0; 1,3; 4,3; 5,0.' };
  if (parts.length > BEZIER_LIMITS.max) return { error: `Use at most ${BEZIER_LIMITS.max} control points.` };
  const points: BzPoint[] = [];
  for (const p of parts) {
    const m = /^\(?\s*(-?\d*\.?\d+)\s*[,\s]\s*(-?\d*\.?\d+)\s*\)?$/.exec(p);
    if (!m) return { error: `"${p}" is not a point. Write x,y and put ; between points.` };
    const q = { x: Number(m[1]), y: Number(m[2]) };
    if (Math.abs(q.x) > BEZIER_LIMITS.coord || Math.abs(q.y) > BEZIER_LIMITS.coord) return { error: `Keep coordinates between −${BEZIER_LIMITS.coord} and ${BEZIER_LIMITS.coord}.` };
    points.push(q);
  }
  if (points.every((p) => p.x === points[0]!.x && p.y === points[0]!.y)) return { error: 'All control points are the same, so there is no curve.' };
  const tt = tText.trim();
  const t = /^\d*\.?\d+$/.test(tt) ? Number(tt) : NaN;
  if (!(t >= 0 && t <= 1)) return { error: 't must be a number from 0 to 1.' };
  return { values: { points, t } };
}

/** The point of the curve at t. */
export function bezierAt(points: BzPoint[], t: number): BzPoint {
  let row = points;
  while (row.length > 1) row = row.slice(1).map((p, i) => ({ x: (1 - t) * row[i]!.x + t * p.x, y: (1 - t) * row[i]!.y + t * p.y }));
  return row[0]!;
}

const DEGREE = ['', 'straight line', 'quadratic curve', 'cubic curve', 'curve of degree 4', 'curve of degree 5'];

export function solveBezier(input: BezierInput): BezierResult {
  const { points, t } = input;
  const n = points.length - 1;
  const levels: BzPoint[][] = [points];
  const notes: string[] = [];
  for (let k = 1; k <= n; k++) {
    const above = levels[k - 1]!;
    const row = above.slice(1).map((p, i) => ({ x: (1 - t) * above[i]!.x + t * p.x, y: (1 - t) * above[i]!.y + t * p.y }));
    levels.push(row);
    const one = `${showBz(1 - t)} × ${showBzPoint(above[0]!)} + ${showBz(t)} × ${showBzPoint(above[1]!)} = ${showBzPoint(row[0]!)}`;
    notes.push(k === n ? `Level ${k}: ${one}. One point is left: it lies on the curve.` : `Level ${k}: ${one}. In the same way for the other neighbours: ${row.slice(1).map(showBzPoint).join(', ')}.`);
  }
  const at = levels[n]![0]!;
  const [a, b] = levels[n - 1]! as [BzPoint, BzPoint];
  const slope = { x: n * (b.x - a.x), y: n * (b.y - a.y) };
  let choose = 1;
  const weights = points.map((_, i) => {
    if (i) choose = (choose * (n - i + 1)) / i;
    return choose * t ** i * (1 - t) ** (n - i);
  });
  const left = levels.map((l) => l[0]!);
  const right = levels.map((l) => l.at(-1)!).reverse();
  const flat = Math.abs(slope.x) < 1e-9 && Math.abs(slope.y) < 1e-9;
  const steep = Math.abs(slope.x) < 1e-9;
  const way = flat ? 'The derivative there is (0, 0), so it gives no direction.' : `The derivative there is ${showBzPoint(slope)}, ${steep ? 'so the tangent is vertical' : `a slope of ${showBz(slope.y / slope.x)}`}.`;
  return { input, levels, at, slope, weights, left, right, notes, answer: `At t = ${showBz(t)} this ${DEGREE[n]} is at ${showBzPoint(at)}. ${way}` };
}
