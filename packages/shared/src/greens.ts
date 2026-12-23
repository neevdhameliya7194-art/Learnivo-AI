/**
 * A line integral ∫ P dx + Q dy along a path of straight pieces, and Green's theorem when the
 * path is closed: the same number from a double integral over the region inside. P and Q are
 * polynomials, so both sides come out exactly. Deterministic, no AI.
 */
import { evalExact, parseExactPoly, showExact, showExactTerms, type ExactTerm } from './exactode';
import { gaussLegendre } from './gaussquad';

export interface GreensInput {
  P: ExactTerm[];
  Q: ExactTerm[];
  points: [number, number][];
  closed: boolean;
}

export interface GreensPiece {
  from: [number, number];
  to: [number, number];
  value: number;
  /** The sum up to the end of this piece. */
  total: number;
  note: string;
}

export interface GreensResult {
  input: GreensInput;
  pieces: GreensPiece[];
  total: number;
  /** ∂Q/∂x − ∂P/∂y. */
  curl: ExactTerm[];
  /** Only for a closed path. */
  region: { area: number; anticlockwise: boolean; integral: number } | null;
  lines: string[];
  answer: string;
}

export const GREENS_LIMITS = { points: 8, coord: 10 } as const;

const s = showExact;
const at = (p: [number, number]) => `(${s(p[0])}, ${s(p[1])})`;

/** a + (b − a)t as text. */
const line = (a: number, b: number) => {
  const d = b - a;
  if (!d) return s(a);
  const step = `${Math.abs(d) === 1 ? '' : s(Math.abs(d))}t`;
  return a ? `${s(a)} ${d < 0 ? '−' : '+'} ${step}` : `${d < 0 ? '−' : ''}${step}`;
};

type Pt = [number, number];
const cross = (a: Pt, b: Pt, c: Pt) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
const within = (a: Pt, b: Pt, p: Pt) => Math.abs(cross(a, b, p)) < 1e-9 && p[0] >= Math.min(a[0], b[0]) - 1e-9 && p[0] <= Math.max(a[0], b[0]) + 1e-9 && p[1] >= Math.min(a[1], b[1]) - 1e-9 && p[1] <= Math.max(a[1], b[1]) + 1e-9;
const meet = (a: Pt, b: Pt, c: Pt, d: Pt) => (cross(a, b, c) * cross(a, b, d) < -1e-12 && cross(c, d, a) * cross(c, d, b) < -1e-12) || within(a, b, c) || within(a, b, d) || within(c, d, a) || within(c, d, b);

export function parseGreens(f: { p: string; q: string; path: string; closed: boolean }): { values?: GreensInput; error?: string } {
  const read = (name: string, text: string) => (/^\s*0\s*$/.test(text) ? { terms: [] as ExactTerm[] } : parseExactPoly(name, text));
  const [P, Q] = [read('P', f.p), read('Q', f.q)];
  if (!P.terms) return { error: P.error!.replace(' Both parts are needed.', ' Write 0 for it.') };
  if (!Q.terms) return { error: Q.error!.replace(' Both parts are needed.', ' Write 0 for it.') };
  const L = GREENS_LIMITS;
  const points: Pt[] = [];
  for (const part of f.path.replace(/[−–]/g, '-').replace(/\s*,\s*/g, ',').split(/[\s;()]+/).filter(Boolean)) {
    const m = /^(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)$/.exec(part);
    if (!m) return { error: `“${part}” is not a point. Write points as x,y with a space between them, such as 0,0 2,0 2,1.` };
    const p: Pt = [Number(m[1]), Number(m[2])];
    if (Math.abs(p[0]) > L.coord || Math.abs(p[1]) > L.coord) return { error: `Keep the coordinates between −${L.coord} and ${L.coord}.` };
    points.push(p);
  }
  // A path typed with its first point again at the end is already closed.
  if (f.closed && points.length > 3 && points[0]!.join() === points.at(-1)!.join()) points.pop();
  if (points.length > L.points) return { error: `Use at most ${L.points} points.` };
  if (points.length < (f.closed ? 3 : 2)) return { error: f.closed ? 'A closed path needs at least 3 points.' : 'A path needs at least 2 points.' };
  if (points.some((p, i) => i > 0 && p.join() === points[i - 1]!.join())) return { error: 'Two points in a row are the same.' };
  if (f.closed) {
    const n = points.length;
    for (let i = 0; i < n; i++)
      for (let j = i + 1; j < n; j++) {
        const [a, b, c, d] = [points[i]!, points[(i + 1) % n]!, points[j]!, points[(j + 1) % n]!];
        const bad = j === i + 1 ? within(a, b, d) || within(c, d, a) : (j + 1) % n === i ? within(c, d, b) || within(a, b, c) : meet(a, b, c, d);
        if (bad) return { error: 'The closed path touches or crosses itself. Green’s theorem here needs one simple region.' };
      }
  }
  return { values: { P: P.terms, Q: Q.terms, points, closed: f.closed } };
}

/** Coefficients in t of (a + b·t)^n. */
function linePower(a: number, b: number, n: number): number[] {
  let out = [1];
  for (let k = 0; k < n; k++) out = Array.from({ length: out.length + 1 }, (_, i) => a * (out[i] ?? 0) + b * (out[i - 1] ?? 0));
  return out;
}

/** The integral of a polynomial over t from 0 to 1 along a straight piece. */
function along(terms: ExactTerm[], [x0, y0]: Pt, [x1, y1]: Pt): number {
  let sum = 0;
  for (const t of terms) {
    const [u, v] = [linePower(x0, x1 - x0, t.px), linePower(y0, y1 - y0, t.py)];
    u.forEach((p, i) => v.forEach((q, j) => (sum += (t.coef * p * q) / (i + j + 1))));
  }
  return sum;
}

export function solveGreens(input: GreensInput): GreensResult {
  const { P, Q, points, closed } = input;
  const ends = closed ? [...points, points[0]!] : points;
  let total = 0;
  const pieces: GreensPiece[] = ends.slice(1).map((to, i) => {
    const from = ends[i]!;
    const value = (to[0] - from[0]) * along(P, from, to) + (to[1] - from[1]) * along(Q, from, to) + 0;
    total += value;
    return { from, to, value, total, note: `Piece ${i + 1}, from ${at(from)} to ${at(to)}: ${s(value)}. Sum so far: ${s(total)}.` };
  });
  const curl: ExactTerm[] = [];
  const add = (coef: number, px: number, py: number) => {
    if (!coef) return;
    const same = curl.find((c) => c.px === px && c.py === py);
    if (same) same.coef += coef;
    else curl.push({ coef, px, py });
  };
  for (const t of Q) add(t.coef * t.px, t.px - 1, t.py);
  for (const t of P) add(-t.coef * t.py, t.px, t.py - 1);
  const rest = curl.filter((t) => Math.abs(t.coef) > 1e-12);
  const free = rest.length === 0;

  let region: GreensResult['region'] = null;
  if (closed) {
    // Triangles from the first corner, with sign. Ten Gauss points are exact for these powers.
    const { t: nodes, w } = gaussLegendre(10);
    let [area, integral] = [0, 0];
    const o = points[0]!;
    for (let i = 1; i + 1 < points.length; i++) {
      const [a, b] = [points[i]!, points[i + 1]!];
      const twice = cross(o, a, b);
      area += twice / 2;
      nodes.forEach((tu, m) =>
        nodes.forEach((tv, n) => {
          const [u, v] = [(tu + 1) / 2, (tv + 1) / 2];
          const [x, y] = [0, 1].map((k) => o[k]! + u * (a[k]! - o[k]! + v * (b[k]! - a[k]!))) as Pt;
          integral += ((w[m]! * w[n]!) / 4) * twice * u * evalExact(rest, x, y);
        }),
      );
    }
    region = { area: Math.abs(area), anticlockwise: area > 0, integral: area > 0 ? integral : -integral };
  }
  const field = `P = ${showExactTerms(P)}, Q = ${showExactTerms(Q)}`;
  const curlText = showExactTerms(rest);
  const lines = [
    `Field: ${field}.`,
    `Along piece 1, from ${at(ends[0]!)} to ${at(ends[1]!)}: x = ${line(ends[0]![0], ends[1]![0])} and y = ${line(ends[0]![1], ends[1]![1])}, with t from 0 to 1. Put these in P dx + Q dy and integrate over t. The other pieces go the same way.`,
    `Pieces: ${pieces.map((p) => s(p.value)).join(', ').replace(/, (?=[^,]*$)/, pieces.length > 1 ? ' and ' : '')}. Together: ${s(total)}.`,
    `∂Q/∂x − ∂P/∂y = ${curlText}.${free ? ' It is zero everywhere, so only the end points matter, not the path between them. Around any closed path the integral is 0.' : ' It is not zero, so another path between the same points can give another value.'}`,
  ];
  if (region) {
    lines.push(
      `Region inside: area ${s(region.area)}, with the path going ${region.anticlockwise ? 'anticlockwise' : 'clockwise'}.`,
      `Green’s theorem: ∬ (${curlText}) dA = ${s(region.integral)}.${region.anticlockwise ? ' That is the line integral again.' : ` The path goes clockwise, so the line integral is minus this: ${s(-region.integral)}.`}`,
    );
  }
  return {
    input,
    pieces,
    total,
    curl: rest,
    region,
    lines,
    answer: closed ? `Around the closed path, ∮ P dx + Q dy = ${s(total)}. Green’s theorem agrees.` : `Along the path, ∫ P dx + Q dy = ${s(total)}.${free ? ' Every other path between these ends gives the same.' : ''}`,
  };
}
