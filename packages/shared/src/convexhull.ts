/**
 * Convex hull by Graham scan (as in CLRS): take the lowest point (leftmost on a tie) as the anchor,
 * sort the others by polar angle about it (keeping only the farthest of points at the same angle),
 * then walk round with a stack, popping the top while it and the new point do not make a left
 * (anticlockwise) turn. The hull is listed anticlockwise; points on an edge are not vertices.
 * Deterministic, no AI.
 */

export const HULL_LIMITS = { maxPoints: 30, maxCoord: 1000 } as const;

export interface HullPoint {
  /** 1-based label in the order typed: P1, P2, … */
  id: number;
  x: number;
  y: number;
}

export interface HullStep {
  /** The point being considered (id), or 0 for the setup rows. */
  point: number;
  /** Ids popped before pushing it. */
  popped: number[];
  /** Stack of ids after this step, bottom first. */
  stack: number[];
  note: string;
}

export interface HullResult {
  points: HullPoint[];
  anchor: number;
  /** Ids in the order the scan visits them (after the anchor), farthest kept at equal angles. */
  order: number[];
  /** Ids dropped because a farther point has the same angle from the anchor. */
  sameAngle: number[];
  steps: HullStep[];
  /** Hull vertex ids, anticlockwise from the anchor. */
  hull: number[];
  collinear: boolean;
  area: number;
  perimeter: number;
  answer: string;
}

export function fmtHull(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Cross product of (b − a) and (c − a): > 0 for a left (anticlockwise) turn. */
export function hullCross(a: { x: number; y: number }, b: { x: number; y: number }, c: { x: number; y: number }): number {
  return (b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x);
}

export function parseHull(text: string): { values?: HullPoint[]; error?: string } {
  const pairs = [...text.matchAll(/\(?\s*(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)\s*\)?/g)];
  const rest = text.replace(/\(?\s*-?\d+(?:\.\d+)?\s*,\s*-?\d+(?:\.\d+)?\s*\)?/g, '').replace(/[\s;]+/g, '');
  if (rest) return { error: `"${rest.slice(0, 12)}" is not a point. Type points as x,y separated by spaces or semicolons, such as 0,0 4,0 2,3.` };
  if (pairs.length < 3) return { error: 'Type at least 3 points, such as 0,0 4,0 2,3.' };
  if (pairs.length > HULL_LIMITS.maxPoints) return { error: `Use at most ${HULL_LIMITS.maxPoints} points.` };
  const points: HullPoint[] = pairs.map((m, i) => ({ id: i + 1, x: Number(m[1]), y: Number(m[2]) }));
  if (points.some((p) => Math.abs(p.x) > HULL_LIMITS.maxCoord || Math.abs(p.y) > HULL_LIMITS.maxCoord)) return { error: `Keep every coordinate between −${HULL_LIMITS.maxCoord} and ${HULL_LIMITS.maxCoord}.` };
  for (let i = 0; i < points.length; i++)
    for (let j = 0; j < i; j++)
      if (points[i]!.x === points[j]!.x && points[i]!.y === points[j]!.y) return { error: `P${j + 1} and P${i + 1} are the same point; type each point once.` };
  return { values: points };
}

export function solveHull(points: HullPoint[]): HullResult {
  const P = (id: number) => `P${id}`;
  let a = points[0]!;
  for (const p of points) if (p.y < a.y || (p.y === a.y && p.x < a.x)) a = p;
  const d2 = (p: HullPoint) => (p.x - a.x) ** 2 + (p.y - a.y) ** 2;
  const others = points.filter((p) => p.id !== a.id);
  others.sort((p, q) => {
    const c = hullCross(a, p, q);
    if (c !== 0) return c > 0 ? -1 : 1;
    return d2(p) - d2(q);
  });
  // Keep only the farthest point of each angle.
  const order: HullPoint[] = [];
  const sameAngle: number[] = [];
  for (let i = 0; i < others.length; i++) {
    const next = others[i + 1];
    if (next && hullCross(a, others[i]!, next) === 0) sameAngle.push(others[i]!.id);
    else order.push(others[i]!);
  }
  const steps: HullStep[] = [];
  steps.push({
    point: 0,
    popped: [],
    stack: [a.id],
    note: `Anchor ${P(a.id)} (${fmtHull(a.x)}, ${fmtHull(a.y)}) is the lowest point. Sorted by angle: ${order.map((p) => P(p.id)).join(', ')}${sameAngle.length ? `; ${sameAngle.map(P).join(', ')} dropped (a farther point has the same angle)` : ''}.`,
  });
  const collinear = order.length < 2;
  const stack: HullPoint[] = [a];
  if (!collinear) {
    stack.push(order[0]!, order[1]!);
    steps.push({ point: order[1]!.id, popped: [], stack: stack.map((p) => p.id), note: `Push ${P(order[0]!.id)} and ${P(order[1]!.id)}, the first two by angle.` });
    for (let i = 2; i < order.length; i++) {
      const p = order[i]!;
      const popped: number[] = [];
      const reasons: string[] = [];
      while (stack.length >= 2) {
        const top = stack[stack.length - 1]!;
        const below = stack[stack.length - 2]!;
        const c = hullCross(below, top, p);
        if (c > 0) break;
        popped.push(top.id);
        reasons.push(`${P(below.id)} → ${P(top.id)} → ${P(p.id)} ${c === 0 ? 'is straight' : 'turns right'}, so pop ${P(top.id)}`);
        stack.pop();
      }
      stack.push(p);
      const top2 = stack[stack.length - 2]!;
      steps.push({
        point: p.id,
        popped,
        stack: stack.map((q) => q.id),
        note: popped.length ? `${reasons.join('; ')}; then push ${P(p.id)}.` : `${P(stack[stack.length - 3]?.id ?? top2.id)} → ${P(top2.id)} → ${P(p.id)} turns left: push ${P(p.id)}.`,
      });
    }
  } else if (order.length === 1) {
    stack.push(order[0]!);
    steps.push({ point: order[0]!.id, popped: [], stack: stack.map((p) => p.id), note: `Every point lies on one line, so the hull is the segment ${P(a.id)}–${P(order[0]!.id)}.` });
  }
  const hull = stack.map((p) => p.id);
  let area = 0;
  let perimeter = 0;
  for (let i = 0; i < stack.length; i++) {
    const p = stack[i]!;
    const q = stack[(i + 1) % stack.length]!;
    area += p.x * q.y - q.x * p.y;
    perimeter += Math.hypot(q.x - p.x, q.y - p.y);
  }
  area = Math.abs(area) / 2;
  if (collinear) perimeter = stack.length === 2 ? 2 * Math.hypot(stack[1]!.x - a.x, stack[1]!.y - a.y) : 0;
  const inside = points.length - hull.length;
  const answer = collinear
    ? `All ${points.length} points lie on one line, so the hull is just the segment ${P(a.id)}–${P(hull[1]!)} (area 0).`
    : `The convex hull has ${hull.length} vertices, anticlockwise ${hull.map(P).join(' → ')}; ${inside} of the ${points.length} points ${inside === 1 ? 'lies' : 'lie'} inside or on an edge. Area ${fmtHull(area)}, perimeter ${fmtHull(perimeter)}.`;
  return { points, anchor: a.id, order: order.map((p) => p.id), sameAngle, steps, hull, collinear, area, perimeter, answer };
}
