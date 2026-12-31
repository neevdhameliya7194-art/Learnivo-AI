/**
 * Pick's theorem: a simple polygon with corners on grid points has area I + B/2 − 1, with I grid
 * points inside and B on the edge. The points inside are counted one by one and the area comes from
 * the shoelace rule, so the two sides are worked out separately. Deterministic, no AI.
 */

export interface PickPoint {
  x: number;
  y: number;
}

export interface PickEdge {
  from: PickPoint;
  to: PickPoint;
  /** gcd(|Δx|, |Δy|): grid steps along the edge. */
  steps: number;
  /** x₁y₂ − x₂y₁. */
  cross: number;
}

export interface PickResult {
  corners: PickPoint[];
  edges: PickEdge[];
  inside: PickPoint[];
  border: PickPoint[];
  /** Twice the signed area. */
  twice: number;
  area: number;
  answer: string;
}

export const PICK_EXAMPLES: { label: string; text: string }[] = [
  { label: 'Triangle', text: '0,0 6,0 2,5' },
  { label: 'Arrow', text: '0,2 5,2 5,0 9,4 5,8 5,6 0,6' },
  { label: 'Empty triangle', text: '0,0 3,2 7,5' },
  { label: 'Star', text: '5,10 6,6 10,5 6,4 5,0 4,4 0,5 4,6' },
];

export const PICK_MAX = 12;

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);
const turn = (a: PickPoint, b: PickPoint, p: PickPoint) => (b.x - a.x) * (p.y - a.y) - (b.y - a.y) * (p.x - a.x);
const onEdge = (a: PickPoint, b: PickPoint, p: PickPoint) => turn(a, b, p) === 0 && Math.min(a.x, b.x) <= p.x && p.x <= Math.max(a.x, b.x) && Math.min(a.y, b.y) <= p.y && p.y <= Math.max(a.y, b.y);

function meet(a: PickPoint, b: PickPoint, p: PickPoint, q: PickPoint): boolean {
  const s = Math.sign;
  if (s(turn(a, b, p)) * s(turn(a, b, q)) < 0 && s(turn(p, q, a)) * s(turn(p, q, b)) < 0) return true;
  return onEdge(a, b, p) || onEdge(a, b, q) || onEdge(p, q, a) || onEdge(p, q, b);
}

export function parsePick(text: string): { values?: PickPoint[]; error?: string } {
  const words = text.replace(/\s*,\s*/g, ',').trim().split(/\s+/).filter(Boolean);
  if (words.length < 3 || words.length > 12) return { error: 'Give 3 to 12 corners, such as 0,0 6,0 2,5.' };
  const v: PickPoint[] = [];
  for (const w of words) {
    const m = /^(\d{1,2}),(\d{1,2})$/.exec(w);
    if (!m || Number(m[1]) > PICK_MAX || Number(m[2]) > PICK_MAX) return { error: `“${w}” is not a corner. Use two whole numbers from 0 to ${PICK_MAX}, such as 3,5.` };
    const p = { x: Number(m[1]), y: Number(m[2]) };
    if (v.some((q) => q.x === p.x && q.y === p.y)) return { error: `The corner ${w} is there twice. The shape closes by itself.` };
    v.push(p);
  }
  const n = v.length;
  const at = (i: number) => v[i % n]!;
  if (v.every((p) => turn(v[0]!, v[1]!, p) === 0)) return { error: 'All corners lie on one line, so there is no area.' };
  for (let i = 0; i < n; i++) {
    // Neighbouring edges share one corner; they may not run back over each other.
    if (onEdge(at(i), at(i + 1), at(i + 2)) || onEdge(at(i + 1), at(i + 2), at(i))) return { error: 'Two edges run over each other. Go round the shape once.' };
    for (let j = i + 2; j < n; j++) {
      if (i === 0 && j === n - 1) continue;
      if (meet(at(i), at(i + 1), at(j), at(j + 1))) return { error: 'Two edges cross or touch. List the corners in order round the shape.' };
    }
  }
  return { values: v };
}

export function solvePick(corners: PickPoint[]): PickResult {
  const edges = corners.map((from, i): PickEdge => {
    const to = corners[(i + 1) % corners.length]!;
    return { from, to, steps: gcd(Math.abs(to.x - from.x), Math.abs(to.y - from.y)), cross: from.x * to.y - to.x * from.y };
  });
  const inside: PickPoint[] = [];
  const border: PickPoint[] = [];
  for (let y = 0; y <= PICK_MAX; y++)
    for (let x = 0; x <= PICK_MAX; x++) {
      const p = { x, y };
      if (edges.some((e) => onEdge(e.from, e.to, p))) {
        border.push(p);
        continue;
      }
      // A ray to the right crosses the outline an odd number of times from inside.
      let odd = false;
      for (const { from: a, to: b } of edges) if (a.y > y !== b.y > y && turn(a, b, p) > 0 === b.y > a.y) odd = !odd;
      if (odd) inside.push(p);
    }
  const twice = edges.reduce((s, e) => s + e.cross, 0);
  const area = Math.abs(twice) / 2;
  return { corners, edges, inside, border, twice, area, answer: `Area = ${inside.length} + ${border.length} ÷ 2 − 1 = ${area} squares.` };
}
