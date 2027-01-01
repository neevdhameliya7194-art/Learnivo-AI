/**
 * Newton's method for two nonlinear equations f(x, y) = 0 and g(x, y) = 0. At each point the curves
 * are replaced by their tangent planes: solve J·(Δx, Δy) = −(f, g) with the Jacobian
 * J = [f_x f_y; g_x g_y] (by Cramer's rule) and move to (x + Δx, y + Δy). The derivatives are exact
 * (symbolic). Stops when the step is below 10⁻⁸, when det J = 0, or after 30 steps.
 * Also traces the curves f = 0 and g = 0 for the drawing. Deterministic, no AI.
 */
import { differentiate, evalExpr, parseExpr, type Expr } from './mathlab';
import { vecFieldDy, vecFieldShow } from './vecfield';

export const NEWT_SYS_LIMITS = { maxText: 60, maxCoord: 100, maxIter: 30, tol: 1e-8, grid: 48 } as const;

export interface NewtSysInput {
  f: string;
  g: string;
  x0: number;
  y0: number;
}

export interface NewtSysRow {
  n: number;
  x: number;
  y: number;
  f: number;
  g: number;
  /** [f_x, f_y, g_x, g_y] */
  j: [number, number, number, number];
  det: number;
  /** The step taken from here; missing when J is singular. */
  dx?: number;
  dy?: number;
  note: string;
}

export type NewtSysStatus = 'converged' | 'singular' | 'undefined' | 'slow';

export interface NewtSysResult {
  input: NewtSysInput;
  /** f_x, f_y, g_x, g_y as text. */
  partials: [string, string, string, string];
  rows: NewtSysRow[];
  status: NewtSysStatus;
  root?: { x: number; y: number };
  answer: string;
}

export function newtSysShow(v: number, digits = 4): string {
  if (Math.abs(v) < 1e-12) return '0';
  const a = Math.abs(v);
  if (a < 1e-3 || a >= 1e6) {
    const [m, e] = v.toExponential(2).split('e');
    return `${Number(m)}×10^${Number(e)}`.replace(/-/g, '−');
  }
  return String(Number(v.toPrecision(digits))).replace('-', '−');
}

export function parseNewtSys(f: string, g: string, x: string, y: string): { values?: NewtSysInput; error?: string } {
  const L = NEWT_SYS_LIMITS;
  for (const [name, t] of [
    ['f', f],
    ['g', g],
  ] as const) {
    if (!t.trim()) return { error: `Write ${name}(x, y), for example ${name === 'f' ? 'x^2 + y^2 - 4' : 'x*y - 1'}.` };
    if (t.length > L.maxText) return { error: `${name}(x, y) is too long: use at most ${L.maxText} characters.` };
    const e = parseExpr(t, true);
    if (e.error) return { error: `In ${name}(x, y): ${e.error}` };
  }
  const n = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(/−/g, '-')));
  const [x0, y0] = [n(x), n(y)];
  if (!(Math.abs(x0) <= L.maxCoord)) return { error: 'The starting x must be a number between −100 and 100.' };
  if (!(Math.abs(y0) <= L.maxCoord)) return { error: 'The starting y must be a number between −100 and 100.' };
  const F = parseExpr(f, true).expr!;
  const G = parseExpr(g, true).expr!;
  if (![F, G, differentiate(F), vecFieldDy(F), differentiate(G), vecFieldDy(G)].every((e) => Number.isFinite(evalExpr(e, x0, y0)))) return { error: 'The functions or their derivatives are not defined at the starting point: choose another one.' };
  return { values: { f: f.trim(), g: g.trim(), x0, y0 } };
}

export function solveNewtSys(input: NewtSysInput): NewtSysResult {
  const L = NEWT_SYS_LIMITS;
  const F = parseExpr(input.f, true).expr!;
  const G = parseExpr(input.g, true).expr!;
  const D = [differentiate(F), vecFieldDy(F), differentiate(G), vecFieldDy(G)] as const;
  const show = newtSysShow;
  const rows: NewtSysRow[] = [];
  let { x0: x, y0: y } = input;
  let status: NewtSysStatus = 'slow';
  for (let n = 0; n < L.maxIter; n++) {
    const f = evalExpr(F, x, y);
    const g = evalExpr(G, x, y);
    const j = D.map((e) => evalExpr(e, x, y)) as [number, number, number, number];
    if (![f, g, ...j].every(Number.isFinite)) {
      status = 'undefined';
      break;
    }
    const det = j[0] * j[3] - j[1] * j[2];
    const scale = Math.abs(j[0] * j[3]) + Math.abs(j[1] * j[2]);
    const here = `At (${show(x, 6)}, ${show(y, 6)}): f = ${show(f)}, g = ${show(g)}, J = [${show(j[0])}, ${show(j[1])}; ${show(j[2])}, ${show(j[3])}]`;
    if (f === 0 && g === 0) {
      rows.push({ n, x, y, f, g, j, det, note: `${here}. Both equations hold exactly, so this is the solution.` });
      status = 'converged';
      break;
    }
    if (Math.abs(det) <= 1e-12 * Math.max(scale, 1e-12)) {
      rows.push({ n, x, y, f, g, j, det, note: `${here}. det J = 0, so the two tangent lines are parallel and there is no single step to take.` });
      status = 'singular';
      break;
    }
    const dx = (-f * j[3] + g * j[1]) / det;
    const dy = (-g * j[0] + f * j[2]) / det;
    rows.push({ n, x, y, f, g, j, det, dx, dy, note: `${here}, det J = ${show(det)}. Step Δx = ${show(dx)}, Δy = ${show(dy)} gives (${show(x + dx, 6)}, ${show(y + dy, 6)}).` });
    x += dx;
    y += dy;
    if (Math.hypot(dx, dy) < L.tol * Math.max(1, Math.hypot(x, y))) {
      status = 'converged';
      break;
    }
  }
  const steps = rows.filter((r) => r.dx !== undefined).length;
  const times = `${steps} step${steps === 1 ? '' : 's'}`;
  const start = `(${show(input.x0)}, ${show(input.y0)})`;
  const last = rows[rows.length - 1]!;
  const answer =
    status === 'converged'
      ? `From ${start} Newton’s method reaches the solution x = ${show(x, 6)}, y = ${show(y, 6)} in ${times}.`
      : status === 'singular'
        ? `Newton’s method stops at (${show(last.x)}, ${show(last.y)}) after ${times}: the Jacobian is singular there (det J = 0). Start somewhere else.`
        : status === 'undefined'
          ? `Newton’s method fails after ${times}: it jumped to (${show(x)}, ${show(y)}), where the functions are not defined. Start nearer the solution.`
          : `No solution found from ${start} in ${times}: the points do not settle. Start somewhere else, or the curves may not cross.`;
  return {
    input,
    partials: D.map((e) => vecFieldShow(e)) as [string, string, string, string],
    rows,
    status,
    ...(status === 'converged' ? { root: { x, y } } : {}),
    answer,
  };
}

export interface NewtSysWindow {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

/** Short segments of the curve e(x, y) = 0 inside a window, by marching squares. */
export function newtSysCurve(text: string, w: NewtSysWindow): [number, number, number, number][] {
  const e: Expr = parseExpr(text, true).expr!;
  const n = NEWT_SYS_LIMITS.grid;
  const X = (i: number) => w.x0 + ((w.x1 - w.x0) * i) / n;
  const Y = (i: number) => w.y0 + ((w.y1 - w.y0) * i) / n;
  const v = Array.from({ length: n + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, k) => evalExpr(e, X(i), Y(k))));
  const out: [number, number, number, number][] = [];
  for (let i = 0; i < n; i++)
    for (let k = 0; k < n; k++) {
      const p = [
        [i, k],
        [i + 1, k],
        [i + 1, k + 1],
        [i, k + 1],
      ] as const;
      const cut: [number, number][] = [];
      for (let s = 0; s < 4; s++) {
        const [a, b] = [p[s]!, p[(s + 1) % 4]!];
        const [va, vb] = [v[a[0]]![a[1]]!, v[b[0]]![b[1]]!];
        if (!Number.isFinite(va) || !Number.isFinite(vb) || va >= 0 === vb >= 0) continue;
        const at = (t: number): [number, number] => [X(a[0]) + t * (X(b[0]) - X(a[0])), Y(a[1]) + t * (Y(b[1]) - Y(a[1]))];
        let lo = 0;
        let hi = 1;
        for (let z = 0; z < 14; z++) {
          const mid = (lo + hi) / 2;
          if (evalExpr(e, ...at(mid)) >= 0 === va >= 0) lo = mid;
          else hi = mid;
        }
        // A jump through infinity (such as 1/x) also changes sign, but the value there does not shrink.
        const m = at((lo + hi) / 2);
        if (Math.abs(evalExpr(e, ...m)) <= 0.01 * (Math.abs(va) + Math.abs(vb))) cut.push(m);
      }
      for (let s = 0; s + 1 < cut.length; s += 2) out.push([...cut[s]!, ...cut[s + 1]!]);
    }
  return out;
}
