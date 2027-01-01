/**
 * Closest pair of points by divide and conquer (Shamos and Hoey).
 *   sort by x; a group of 2 or 3 points is compared directly
 *   larger group: split at the middle point, solve both halves, d = the smaller distance
 *   strip: only points nearer than d to the dividing line can form a better pair; go through them
 *   by y and compare each with the next ones while the difference in y is below d
 * Deterministic, no AI.
 */

export const CLOSEST_LIMITS = { min: 2, max: 16, coord: 1000 } as const;

export interface CpPoint {
  /** P1, P2… in the order typed. */
  name: string;
  x: number;
  y: number;
}

export interface CpPair {
  a: CpPoint;
  b: CpPoint;
  d: number;
}

export interface CpStep {
  kind: 'group' | 'strip';
  /** The points of this part, from left to right. */
  points: CpPoint[];
  /** The dividing line (strip steps only). */
  line: number | null;
  /** The smaller distance of the two halves (strip steps only). */
  before: number | null;
  strip: CpPoint[];
  compared: CpPair[];
  best: CpPair;
  note: string;
}

export interface CpResult {
  input: CpPoint[];
  sorted: CpPoint[];
  steps: CpStep[];
  best: CpPair;
  /** Distances worked out, and what comparing every pair would need. */
  count: number;
  all: number;
  answer: string;
}

export function showCp(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const at = (p: CpPoint) => `${p.name} (${showCp(p.x)}, ${showCp(p.y)})`;

export function parseClosest(text: string): { values?: CpPoint[]; error?: string } {
  const parts = text
    .replace(/−/g, '-')
    .split(/[;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (parts.length < CLOSEST_LIMITS.min) return { error: 'Type at least two points, such as 2,3; 5,1; 6,4.' };
  if (parts.length > CLOSEST_LIMITS.max) return { error: `Use at most ${CLOSEST_LIMITS.max} points.` };
  const out: CpPoint[] = [];
  for (const [i, p] of parts.entries()) {
    const m = /^\(?\s*(-?\d*\.?\d+)\s*[,\s]\s*(-?\d*\.?\d+)\s*\)?$/.exec(p);
    if (!m) return { error: `"${p}" is not a point. Write x,y and put ; between points.` };
    const [x, y] = [Number(m[1]), Number(m[2])];
    if (Math.abs(x) > CLOSEST_LIMITS.coord || Math.abs(y) > CLOSEST_LIMITS.coord) return { error: `Keep coordinates between −${CLOSEST_LIMITS.coord} and ${CLOSEST_LIMITS.coord}.` };
    const same = out.find((q) => q.x === x && q.y === y);
    if (same) return { error: `Point ${i + 1} is the same as point ${same.name.slice(1)}. Two equal points are always the closest pair.` };
    out.push({ name: `P${i + 1}`, x, y });
  }
  return { values: out };
}

export function solveClosest(input: CpPoint[]): CpResult {
  const sorted = [...input].sort((p, q) => p.x - q.x || p.y - q.y);
  const steps: CpStep[] = [];
  let count = 0;
  const pair = (a: CpPoint, b: CpPoint): CpPair => {
    count++;
    return { a, b, d: Math.hypot(a.x - b.x, a.y - b.y) };
  };
  const solve = (pts: CpPoint[]): CpPair => {
    if (pts.length <= 3) {
      const compared: CpPair[] = [];
      for (let i = 0; i < pts.length; i++) for (let j = i + 1; j < pts.length; j++) compared.push(pair(pts[i]!, pts[j]!));
      const best = compared.reduce((m, p) => (p.d < m.d ? p : m));
      steps.push({ kind: 'group', points: pts, line: null, before: null, strip: [], compared, best, note: `${pts.map((p) => p.name).join(', ')}: a small group, so compare directly. ${compared.map((p) => `${p.a.name}${p.b.name} = ${showCp(p.d)}`).join(', ')}. Closest here: ${best.a.name} and ${best.b.name}.` });
      return best;
    }
    const mid = Math.floor(pts.length / 2);
    const line = pts[mid]!.x;
    const left = solve(pts.slice(0, mid));
    const right = solve(pts.slice(mid));
    const start = left.d <= right.d ? left : right;
    let best = start;
    const strip = pts.filter((p) => Math.abs(p.x - line) < start.d).sort((p, q) => p.y - q.y || p.x - q.x);
    const compared: CpPair[] = [];
    for (let i = 0; i < strip.length; i++) {
      for (let j = i + 1; j < strip.length && strip[j]!.y - strip[i]!.y < best.d; j++) {
        const p = pair(strip[i]!, strip[j]!);
        compared.push(p);
        if (p.d < best.d) best = p;
      }
    }
    const head = `Join at x = ${showCp(line)}: left ${showCp(left.d)}, right ${showCp(right.d)}, so d = ${showCp(start.d)}. `;
    const inside = strip.length === 0 ? 'No point is nearer than d to the line.' : `Nearer than d to the line: ${strip.map((p) => p.name).join(', ')}. `;
    const did = strip.length === 0 ? '' : compared.length === 0 ? 'No two of them are near enough in y, so nothing is compared.' : `Compared: ${compared.map((p) => `${p.a.name}${p.b.name} = ${showCp(p.d)}`).join(', ')}. `;
    const end = compared.length === 0 ? '' : best === start ? 'No better pair across the line.' : `Better: ${best.a.name} and ${best.b.name}, d = ${showCp(best.d)}.`;
    steps.push({ kind: 'strip', points: pts, line, before: start.d, strip, compared, best, note: (head + inside + did + end).trim() });
    return best;
  };
  const best = solve(sorted);
  const all = (input.length * (input.length - 1)) / 2;
  const answer = `The closest points are ${at(best.a)} and ${at(best.b)}, ${showCp(best.d)} apart. ${count} distance${count === 1 ? ' was' : 's were'} worked out; comparing every pair needs ${all}.`;
  return { input, sorted, steps, best, count, all, answer };
}
