/**
 * Silhouette score of a clustering, for points in the plane.
 * For each point: a = mean distance to the others in its own group,
 * b = smallest mean distance to the points of another group,
 * s = (b − a) ÷ max(a, b), from −1 to 1; a point alone in its group gets 0. Deterministic, no AI.
 */

export interface SilPoint {
  x: number;
  y: number;
  group: number;
}

export interface SilInput {
  points: SilPoint[];
  groups: number;
}

export interface SilRow extends SilPoint {
  /** null for a point alone in its group. */
  a: number | null;
  b: number;
  /** The group that b belongs to. */
  near: number;
  s: number;
}

export interface SilResult {
  input: SilInput;
  rows: SilRow[];
  groupMean: number[];
  mean: number;
  /** Rows with a negative score, as indexes. */
  misfits: number[];
  verdict: string;
  answer: string;
}

export const SIL_EXAMPLES: { label: string; text: string }[] = [
  { label: '3 groups', text: '1,1 2,1 1,2\n8,1 9,2 8,2\n4,8 5,8 5,9' },
  { label: 'Same points, 2 groups', text: '1,1 2,1 1,2 8,1 9,2 8,2\n4,8 5,8 5,9' },
  { label: 'Same points, 4 groups', text: '1,1 2,1 1,2\n8,1 9,2\n8,2\n4,8 5,8 5,9' },
  { label: 'One in the wrong group', text: '1,1 2,1 1,2 7,2\n8,1 9,2 8,2\n4,8 5,8 5,9' },
];

export const silName = (g: number) => 'ABCD'[g]!;

export function fmtSil(v: number): string {
  if (Math.abs(v) < 5e-7) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseSil(text: string): { values?: SilInput; error?: string } {
  const lines = text.split('\n').map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2 || lines.length > 4) return { error: 'Write 2 to 4 groups, one on each line.' };
  const points: SilPoint[] = [];
  for (const [group, line] of lines.entries()) {
    for (const word of line.replace(/−/g, '-').replace(/\s*,\s*/g, ',').split(/\s+/)) {
      const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(word);
      if (!m) return { error: `“${word}” is not a point. Write points like 1,2 with spaces between them.` };
      const [x, y] = [Number(m[1]), Number(m[2])];
      if (Math.abs(x) > 100 || Math.abs(y) > 100) return { error: 'Coordinates go from −100 to 100.' };
      if (points.some((p) => p.x === x && p.y === y)) return { error: `The point ${word.replace(/-/g, '−')} is there twice.` };
      points.push({ x, y, group });
    }
  }
  if (points.length > 16) return { error: 'Use at most 16 points in all.' };
  if (points.length < 3) return { error: 'Use at least 3 points in all.' };
  return { values: { points, groups: lines.length } };
}

export function solveSil(input: SilInput): SilResult {
  const { points, groups } = input;
  const rows = points.map((p, i): SilRow => {
    const sum = Array<number>(groups).fill(0);
    const count = Array<number>(groups).fill(0);
    points.forEach((q, j) => {
      if (j === i) return;
      sum[q.group]! += Math.hypot(p.x - q.x, p.y - q.y);
      count[q.group]! += 1;
    });
    let near = -1;
    let b = Infinity;
    for (let g = 0; g < groups; g++) {
      if (g === p.group) continue;
      const m = sum[g]! / count[g]!;
      if (m < b - 1e-12) [b, near] = [m, g];
    }
    const a = count[p.group] ? sum[p.group]! / count[p.group]! : null;
    return { ...p, a, b, near, s: a === null ? 0 : (b - a) / Math.max(a, b) };
  });
  const avg = (xs: SilRow[]) => xs.reduce((t, r) => t + r.s, 0) / xs.length;
  const mean = avg(rows);
  const misfits = rows.flatMap((r, i) => (r.s < -1e-12 ? [i] : []));
  const verdict = mean > 0.7 ? 'clear groups' : mean > 0.5 ? 'reasonable groups' : mean > 0.25 ? 'weak groups' : 'no real groups';
  const wrong = misfits.length === 0 ? 'No point is closer to another group.' : misfits.length === 1 ? `One point, (${fmtSil(rows[misfits[0]!]!.x)}, ${fmtSil(rows[misfits[0]!]!.y)}), is closer to group ${silName(rows[misfits[0]!]!.near)} than to its own.` : `${misfits.length} points are closer to another group than to their own.`;
  return {
    input,
    rows,
    groupMean: Array.from({ length: groups }, (_, g) => avg(rows.filter((r) => r.group === g))),
    mean,
    misfits,
    verdict,
    answer: `Mean silhouette ${fmtSil(mean)}: ${verdict}. ${wrong}`,
  };
}
