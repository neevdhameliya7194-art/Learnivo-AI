/**
 * Linear programming in two variables by the graphical (corner point) method: every
 * intersection of two boundary lines, which of them are feasible, the objective at each
 * corner, and the optimum, with infeasible and unbounded problems named. x ≥ 0 and y ≥ 0
 * are always assumed. Deterministic, no AI.
 */

export const LP_LIMITS = { maxConstraints: 6, maxCoefficient: 1_000_000 } as const;

export type LpSense = 'max' | 'min';
export type LpRelation = '<=' | '>=' | '=';
export interface LpConstraint {
  a: number;
  b: number;
  relation: LpRelation;
  c: number;
  text: string;
}
export interface LpProblem {
  sense: LpSense;
  /** z = p·x + q·y */
  p: number;
  q: number;
  objectiveText: string;
  constraints: LpConstraint[];
}

const EPS = 1e-9;
export function showLp(v: number): string {
  const r = Math.round(v * 10000) / 10000;
  return Object.is(r, -0) ? '0' : String(r);
}
/** The same, with a real minus sign for reading. */
const showSigned = (v: number) => showLp(v).replace('-', '−');

function linearText(a: number, b: number): string {
  const term = (coef: number, name: string, first: boolean) => {
    if (coef === 0) return '';
    const mag = Math.abs(coef) === 1 ? '' : showLp(Math.abs(coef));
    return first ? `${coef < 0 ? '−' : ''}${mag}${name}` : ` ${coef < 0 ? '−' : '+'} ${mag}${name}`;
  };
  const x = term(a, 'x', true);
  const y = term(b, 'y', x === '');
  return x + y || '0';
}

/** "3x + 5y", "x - 2.5y", "-y": coefficients of x and y. */
function parseLinear(text: string): { a: number; b: number } | null {
  const s = text.replace(/\s+/g, '').replace(/[−–]/g, '-').replace(/\*/g, '').toLowerCase();
  if (!s) return null;
  const re = /([+-]?)(\d+(?:\.\d+)?|\.\d+)?([xy])/g;
  let a = 0;
  let b = 0;
  let covered = 0;
  let seen = '';
  for (const m of s.matchAll(re)) {
    if (m.index !== covered) return null;
    covered += m[0].length;
    if (covered > m[0].length && !m[1]) return null;
    if (seen.includes(m[3]!)) return null;
    seen += m[3];
    const v = (m[1] === '-' ? -1 : 1) * (m[2] === undefined ? 1 : Number(m[2]));
    if (m[3] === 'x') a = v;
    else b = v;
  }
  return covered === s.length && seen ? { a, b } : null;
}

/** Objective like "max 3x + 5y" or "minimise z = 2x + 3y"; constraints one per line like "x + 2y <= 14". */
export function parseLp(objectiveText: string, constraintsText: string): { problem?: LpProblem; error?: string } {
  const om = /^\s*(maximi[sz]e|minimi[sz]e|max|min)\s*(?:z\s*=)?\s*(.+)$/i.exec(objectiveText);
  if (!om) return { error: 'Start the objective with max or min, like max 3x + 5y.' };
  const sense: LpSense = om[1]!.toLowerCase().startsWith('max') ? 'max' : 'min';
  const obj = parseLinear(om[2]!);
  if (!obj) return { error: 'Write the objective in x and y, like max 3x + 5y.' };
  if (obj.a === 0 && obj.b === 0) return { error: 'The objective is 0 everywhere. Give x or y a coefficient.' };
  const lines = constraintsText.split(/[\n;]+/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Type at least one constraint, like x + 2y <= 14.' };
  if (lines.length > LP_LIMITS.maxConstraints) return { error: `Use at most ${LP_LIMITS.maxConstraints} constraints. (x ≥ 0 and y ≥ 0 are already included.)` };
  const constraints: LpConstraint[] = [];
  for (const line of lines) {
    const m = /^(.+?)\s*(<=|>=|≤|≥|=<|=>|=|<|>)\s*(-?\s*\d+(?:\.\d+)?)\s*$/.exec(line.replace(/[−–]/g, '-'));
    if (!m) return { error: `"${line.slice(0, 24)}" is not a constraint. Write it like x + 2y <= 14, with a number on the right.` };
    if (m[2] === '<' || m[2] === '>') return { error: 'Use <= or >= (strict < and > have no corner points to test).' };
    const lhs = parseLinear(m[1]!);
    if (!lhs) return { error: `"${m[1]!.trim().slice(0, 20)}" should use only x and y, like x + 2y.` };
    if (lhs.a === 0 && lhs.b === 0) return { error: 'A constraint needs x or y on its left side.' };
    const relation: LpRelation = m[2] === '<=' || m[2] === '≤' || m[2] === '=<' ? '<=' : m[2] === '=' ? '=' : '>=';
    const c = Number(m[3]!.replace(/\s+/g, ''));
    if ([lhs.a, lhs.b, c].some((v) => Math.abs(v) > LP_LIMITS.maxCoefficient)) return { error: 'Keep the numbers within one million.' };
    constraints.push({ ...lhs, relation, c, text: `${linearText(lhs.a, lhs.b)} ${relation === '<=' ? '≤' : relation === '>=' ? '≥' : '='} ${showSigned(c)}` });
  }
  if (Math.abs(obj.a) > LP_LIMITS.maxCoefficient || Math.abs(obj.b) > LP_LIMITS.maxCoefficient) return { error: 'Keep the numbers within one million.' };
  return { problem: { sense, p: obj.a, q: obj.b, objectiveText: `${sense === 'max' ? 'Maximise' : 'Minimise'} z = ${linearText(obj.a, obj.b)}`, constraints } };
}

export interface LpPoint {
  x: number;
  y: number;
  /** Which two boundary lines meet here, e.g. "(1) and (2)" or "(1) and the x-axis". */
  from: string;
  feasible: boolean;
  /** The first condition it breaks, when it is not feasible. */
  breaks: string | null;
  z: number;
}
export interface LpResult {
  status: 'optimal' | 'infeasible' | 'unbounded';
  points: LpPoint[];
  corners: LpPoint[];
  best: LpPoint[];
  value: number | null;
  answer: string;
  notes: string[];
}

export function solveLp(problem: LpProblem): LpResult {
  // Boundary lines a·x + b·y = c, with the two axes last.
  const lines = [
    ...problem.constraints.map((k, i) => ({ a: k.a, b: k.b, c: k.c, name: `(${i + 1})` })),
    { a: 1, b: 0, c: 0, name: 'the y-axis' },
    { a: 0, b: 1, c: 0, name: 'the x-axis' },
  ];
  const breaks = (x: number, y: number): string | null => {
    if (x < -EPS) return 'x ≥ 0';
    if (y < -EPS) return 'y ≥ 0';
    for (let i = 0; i < problem.constraints.length; i++) {
      const k = problem.constraints[i]!;
      const v = k.a * x + k.b * y;
      const tol = EPS * Math.max(1, Math.abs(k.c), Math.abs(v));
      if ((k.relation === '<=' && v > k.c + tol) || (k.relation === '>=' && v < k.c - tol) || (k.relation === '=' && Math.abs(v - k.c) > tol)) return `(${i + 1})`;
    }
    return null;
  };
  const tidy = (v: number) => (Math.abs(v) < 1e-9 ? 0 : Math.round(v * 1e9) / 1e9);
  const points: LpPoint[] = [];
  for (let i = 0; i < lines.length; i++)
    for (let j = i + 1; j < lines.length; j++) {
      const [L, M] = [lines[i]!, lines[j]!];
      const det = L.a * M.b - M.a * L.b;
      if (Math.abs(det) < EPS) continue;
      const x = tidy((L.c * M.b - M.c * L.b) / det);
      const y = tidy((L.a * M.c - M.a * L.c) / det);
      const same = points.find((p) => Math.abs(p.x - x) < 1e-7 && Math.abs(p.y - y) < 1e-7);
      if (same) continue;
      const b = breaks(x, y);
      points.push({ x, y, from: `${L.name} and ${M.name}`, feasible: b === null, breaks: b, z: tidy(problem.p * x + problem.q * y) });
    }
  const corners = points.filter((p) => p.feasible).sort((p, q) => p.x - q.x || p.y - q.y);
  const notes: string[] = [];
  if (!corners.length) {
    return { status: 'infeasible', points, corners, best: [], value: null, answer: 'No feasible solution: no point satisfies every constraint at once.', notes: ['Every intersection of two boundary lines breaks at least one constraint, so the feasible region is empty.'] };
  }
  // Unbounded when the region has a direction to run off in along which z keeps improving.
  const signed = problem.sense === 'max' ? 1 : -1;
  const allowed = (dx: number, dy: number) => {
    if (dx < -EPS || dy < -EPS) return false;
    return problem.constraints.every((k) => {
      const v = k.a * dx + k.b * dy;
      return k.relation === '<=' ? v <= EPS : k.relation === '>=' ? v >= -EPS : Math.abs(v) <= EPS;
    });
  };
  const directions = lines.flatMap((L) => [[-L.b, L.a], [L.b, -L.a]] as [number, number][]);
  const escape = directions.find(([dx, dy]) => allowed(dx, dy) && signed * (problem.p * dx + problem.q * dy) > EPS);
  const openRegion = directions.some(([dx, dy]) => allowed(dx, dy));
  if (escape) {
    return {
      status: 'unbounded',
      points,
      corners,
      best: [],
      value: null,
      answer: `Unbounded: z can be made as ${problem.sense === 'max' ? 'large' : 'small'} as you like, so there is no ${problem.sense === 'max' ? 'maximum' : 'minimum'}.`,
      notes: [`The feasible region is open, and moving in the direction (${showLp(escape[0])}, ${showLp(escape[1])}) stays feasible while z keeps ${problem.sense === 'max' ? 'rising' : 'falling'}.`],
    };
  }
  const value = corners.reduce((acc, p) => (signed * p.z > signed * acc ? p.z : acc), corners[0]!.z);
  const best = corners.filter((p) => Math.abs(p.z - value) <= 1e-7 * Math.max(1, Math.abs(value)));
  if (openRegion) notes.push(`The feasible region is open (it has no boundary on one side), but z gets worse in that direction, so the ${problem.sense === 'max' ? 'maximum' : 'minimum'} is still at a corner.`);
  if (best.length > 1) notes.push(`Two corners give the same value, so every point on the edge between them is also optimal (the objective line is parallel to that edge).`);
  const at = best.map((p) => `(${showLp(p.x)}, ${showLp(p.y)})`).join(' and ');
  return { status: 'optimal', points, corners, best, value, answer: `${problem.sense === 'max' ? 'Maximum' : 'Minimum'} z = ${showSigned(value)} at ${at}`, notes };
}
