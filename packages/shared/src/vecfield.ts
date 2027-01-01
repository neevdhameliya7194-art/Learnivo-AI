/**
 * Divergence and curl of a plane vector field F = P(x, y) i + Q(x, y) j.
 *   div F = ∂P/∂x + ∂Q/∂y          (net outflow per unit area: a source if > 0, a sink if < 0)
 *   curl F = (∂Q/∂x − ∂P/∂y) k     (twice the local angular velocity: anticlockwise if > 0)
 * Partial derivatives are taken symbolically (∂/∂y by swapping x and y). Green's theorem is checked
 * numerically: the circulation round a small square ÷ its area tends to the curl, the outward flux
 * ÷ area to the divergence. Deterministic, no AI.
 */
import { differentiate, evalExpr, parseExpr, showExpr, simplify, type Expr } from './mathlab';
import { sig4 } from './thermo';

export const VEC_FIELD_LIMITS = { maxCoord: 100, maxText: 80, half: 2, grid: 9, square: 0.02 } as const;

export interface VecFieldInput {
  pText: string;
  qText: string;
  x0: number;
  y0: number;
}

export type VecFieldKind = 'source' | 'sink' | 'none';
export type VecFieldTurn = 'anticlockwise' | 'clockwise' | 'none';

export interface VecFieldArrow {
  x: number;
  y: number;
  u: number;
  v: number;
}

export interface VecFieldResult {
  input: VecFieldInput;
  p: Expr;
  q: Expr;
  pxText: string;
  qyText: string;
  qxText: string;
  pyText: string;
  divText: string;
  curlText: string;
  /** F at the point. */
  f: [number, number];
  div: number;
  curl: number;
  kind: VecFieldKind;
  turn: VecFieldTurn;
  /** Circulation round the small square ÷ area, and outward flux ÷ area (Green's theorem). */
  circulation: number;
  flux: number;
  /** Curl is (numerically) zero at every grid point of the plotted square. */
  curlFreeOnGrid: boolean;
  divFreeOnGrid: boolean;
  arrows: VecFieldArrow[];
  steps: string[];
  answer: string;
}

/** Swap x and y in an expression (so ∂/∂y can reuse the x-derivative). */
function swapXY(e: Expr): Expr {
  switch (e.k) {
    case 'var':
      return { k: 'var', name: e.name === 'x' ? 'y' : 'x' };
    case 'neg':
      return { k: 'neg', a: swapXY(e.a) };
    case 'fn':
      return { k: 'fn', name: e.name, a: swapXY(e.a) };
    case 'bin':
      return { k: 'bin', op: e.op, a: swapXY(e.a), b: swapXY(e.b) };
    default:
      return e;
  }
}

function dx(e: Expr): Expr {
  return differentiate(e);
}

/** The partial derivative with respect to y. */
export function vecFieldDy(e: Expr): Expr {
  return swapXY(differentiate(swapXY(e)));
}

/** An expression for display, with the true minus sign. */
export function vecFieldShow(e: Expr): string {
  return showExpr(e).replace(/-/g, '−');
}

const ZERO = 1e-9;

/** True when an expression is 0 at a spread of sample points (so 2x − 2x shows as "2x − 2x = 0"). */
function vanishes(e: Expr): boolean {
  const pts = [
    [0.3, -1.7],
    [1.1, 2.3],
    [-2.9, 0.7],
    [3.7, -3.1],
    [-0.6, -0.4],
    [5.3, 4.9],
  ] as const;
  return pts.every(([x, y]) => Math.abs(evalExpr(e, x, y)) < ZERO);
}

function showZero(e: Expr): string {
  const t = vecFieldShow(e);
  return t !== '0' && vanishes(e) ? `${t} = 0` : t;
}
const sign = (v: number) => (Math.abs(v) < ZERO ? 0 : v > 0 ? 1 : -1);

export function parseVecField(pText: string, qText: string, xText: string, yText: string): { values?: VecFieldInput; error?: string } {
  const L = VEC_FIELD_LIMITS;
  for (const [name, t] of [
    ['P', pText],
    ['Q', qText],
  ] as const) {
    if (!t.trim()) return { error: `Write ${name}(x, y), for example ${name === 'P' ? 'x*y' : 'x^2 - y'}.` };
    if (t.length > L.maxText) return { error: `${name}(x, y) is too long: use at most 80 characters.` };
    const e = parseExpr(t, true);
    if (e.error) return { error: `In ${name}(x, y): ${e.error}` };
  }
  const n = (s: string) => (s.trim() === '' ? NaN : Number(s.trim().replace(/−/g, '-')));
  const x0 = n(xText);
  const y0 = n(yText);
  if (!Number.isFinite(x0) || Math.abs(x0) > L.maxCoord) return { error: 'The point’s x must be a number between −100 and 100.' };
  if (!Number.isFinite(y0) || Math.abs(y0) > L.maxCoord) return { error: 'The point’s y must be a number between −100 and 100.' };
  const p = parseExpr(pText, true).expr!;
  const q = parseExpr(qText, true).expr!;
  const vals = [evalExpr(p, x0, y0), evalExpr(q, x0, y0), evalExpr(dx(p), x0, y0), evalExpr(vecFieldDy(p), x0, y0), evalExpr(dx(q), x0, y0), evalExpr(vecFieldDy(q), x0, y0)];
  if (!vals.every(Number.isFinite)) return { error: `The field or its derivatives are not defined at (${sig4(x0)}, ${sig4(y0)}): choose another point.` };
  return { values: { pText: pText.trim(), qText: qText.trim(), x0, y0 } };
}

/** ∫ of F·(direction) along a straight side, by Simpson's rule with 20 intervals. */
function sideIntegral(p: Expr, q: Expr, ax: number, ay: number, bx: number, by: number, normal: boolean): number {
  const n = 20;
  const tx = bx - ax;
  const ty = by - ay;
  let s = 0;
  for (let i = 0; i <= n; i++) {
    const x = ax + (tx * i) / n;
    const y = ay + (ty * i) / n;
    const P = evalExpr(p, x, y);
    const Q = evalExpr(q, x, y);
    // Tangential: F·dr = P dx + Q dy. Outward normal for an anticlockwise path: F·n ds = P dy − Q dx.
    const val = normal ? P * ty - Q * tx : P * tx + Q * ty;
    s += (i === 0 || i === n ? 1 : i % 2 ? 4 : 2) * val;
  }
  return s / (3 * n);
}

export function solveVecField(input: VecFieldInput): VecFieldResult {
  const L = VEC_FIELD_LIMITS;
  const { x0, y0 } = input;
  const p = parseExpr(input.pText, true).expr!;
  const q = parseExpr(input.qText, true).expr!;
  const px = dx(p);
  const py = vecFieldDy(p);
  const qx = dx(q);
  const qy = vecFieldDy(q);
  const divE = simplify({ k: 'bin', op: '+', a: px, b: qy });
  const curlE = simplify({ k: 'bin', op: '-', a: qx, b: py });
  const f: [number, number] = [evalExpr(p, x0, y0), evalExpr(q, x0, y0)];
  const div = evalExpr(px, x0, y0) + evalExpr(qy, x0, y0);
  const curl = evalExpr(qx, x0, y0) - evalExpr(py, x0, y0);
  const kind: VecFieldKind = sign(div) > 0 ? 'source' : sign(div) < 0 ? 'sink' : 'none';
  const turn: VecFieldTurn = sign(curl) > 0 ? 'anticlockwise' : sign(curl) < 0 ? 'clockwise' : 'none';

  // Green's theorem on a small square centred on the point, traversed anticlockwise.
  const h = L.square;
  const c = [
    [x0 - h / 2, y0 - h / 2],
    [x0 + h / 2, y0 - h / 2],
    [x0 + h / 2, y0 + h / 2],
    [x0 - h / 2, y0 + h / 2],
  ] as const;
  let circ = 0;
  let flux = 0;
  for (let i = 0; i < 4; i++) {
    const a = c[i]!;
    const b = c[(i + 1) % 4]!;
    circ += sideIntegral(p, q, a[0], a[1], b[0], b[1], false);
    flux += sideIntegral(p, q, a[0], a[1], b[0], b[1], true);
  }

  // Grid over the plotted square for the arrows and the curl-free / divergence-free checks.
  const arrows: VecFieldArrow[] = [];
  let curlFree = true;
  let divFree = true;
  for (let i = 0; i < L.grid; i++) {
    for (let j = 0; j < L.grid; j++) {
      const x = x0 - L.half + (2 * L.half * i) / (L.grid - 1);
      const y = y0 - L.half + (2 * L.half * j) / (L.grid - 1);
      const u = evalExpr(p, x, y);
      const v = evalExpr(q, x, y);
      if (Number.isFinite(u) && Number.isFinite(v)) arrows.push({ x, y, u, v });
      const cu = evalExpr(qx, x, y) - evalExpr(py, x, y);
      const dv = evalExpr(px, x, y) + evalExpr(qy, x, y);
      if (!(Math.abs(cu) < ZERO)) curlFree = false;
      if (!(Math.abs(dv) < ZERO)) divFree = false;
    }
  }

  const s = sig4;
  const pt = `(${s(x0)}, ${s(y0)})`;
  const sh = vecFieldShow;
  const steps = [
    `Partial derivatives: ∂P/∂x = ${sh(px)}, ∂P/∂y = ${sh(py)}, ∂Q/∂x = ${sh(qx)}, ∂Q/∂y = ${sh(qy)}.`,
    `div F = ∂P/∂x + ∂Q/∂y = ${showZero(divE)}; at ${pt} it is ${s(div)}${kind === 'source' ? ': more flows out than in, a source' : kind === 'sink' ? ': more flows in than out, a sink' : ': no net outflow'}.`,
    `curl F = (∂Q/∂x − ∂P/∂y) k = ${showZero(curlE)}; at ${pt} it is ${s(curl)}${turn === 'none' ? ': no rotation' : `: a small paddle wheel turns ${turn}`}.`,
    `Green's theorem check on a ${s(h)} × ${s(h)} square round the point: circulation ÷ area = ${s(circ / (h * h))} ≈ curl, outward flux ÷ area = ${s(flux / (h * h))} ≈ div.`,
    curlFree
      ? 'The curl is 0 at every grid point of the plotted square, so here the field behaves like a gradient (conservative): line integrals depend only on the end points.'
      : 'The curl is not 0 everywhere on the plotted square, so the field is not conservative there.',
  ];
  const kindText = kind === 'source' ? 'a source' : kind === 'sink' ? 'a sink' : 'neither a source nor a sink';
  const turnText = turn === 'none' ? 'does not rotate' : `turns ${turn}`;
  const answer = `At ${pt}: F = (${s(f[0])}, ${s(f[1])}), div F = ${s(div)}, curl F = ${s(curl)} k. The point is ${kindText} and the field ${turnText} there.`;
  return {
    input,
    p,
    q,
    pxText: sh(px),
    qyText: sh(qy),
    qxText: sh(qx),
    pyText: sh(py),
    divText: showZero(divE),
    curlText: showZero(curlE),
    f,
    div,
    curl,
    kind,
    turn,
    circulation: circ / (h * h),
    flux: flux / (h * h),
    curlFreeOnGrid: curlFree,
    divFreeOnGrid: divFree,
    arrows,
    steps,
    answer,
  };
}
