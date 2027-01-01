/**
 * Gradient and directional derivative of the quadratic
 *   f(x, y) = ax² + bxy + cy² + dx + ey + g
 * at a point, along a direction that need not be a unit vector:
 *   ∇f = (f_x, f_y),  D_û f = ∇f · û = |∇f| cos θ,
 * with the direction of steepest rise, the direction of no change (along the level curve)
 * and the tangent plane. Deterministic, no AI.
 */
import { extremaPoly, extremaValue } from './extrema';

export const DIRDERIV_LIMITS = { maxAbs: 100, half: 2 } as const;

export interface DirDerivInput {
  /** a, b, c, d, e, g */
  coef: [number, number, number, number, number, number];
  point: [number, number];
  dir: [number, number];
}

export type DirDerivKind = 'rises' | 'falls' | 'level' | 'stationary';

export interface DirDerivResult {
  input: DirDerivInput;
  fText: string;
  fxText: string;
  fyText: string;
  /** f at the point. */
  f0: number;
  fx: number;
  fy: number;
  /** |∇f| */
  mag: number;
  /** Unit vector along the chosen direction. */
  unit: [number, number];
  /** The directional derivative ∇f · û. */
  dd: number;
  /** Angle between ∇f and the direction, in degrees (absent at a stationary point). */
  angle?: number;
  /** Unit vector of steepest rise (absent at a stationary point). */
  steepest?: [number, number];
  /** A unit vector along the level curve, where f does not change to first order. */
  along?: [number, number];
  kind: DirDerivKind;
  planeText: string;
  steps: string[];
  answer: string;
}

const EPS = 1e-9;
const sig = (v: number) => (Math.abs(v) < 5e-10 ? '0' : String(Number(v.toPrecision(4))).replace('-', '−'));
const vec = (x: number, y: number) => `(${sig(x)}, ${sig(y)})`;

function numbers(text: string): { values?: number[]; bad?: string } {
  const parts = text
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const values: number[] = [];
  for (const p of parts) {
    const t = p.replace(/[−–]/g, '-');
    if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return { bad: p };
    values.push(Number(t));
  }
  return { values };
}

export function parseDirDeriv(coefText: string, pointText: string, dirText: string): { values?: DirDerivInput; error?: string } {
  const c = numbers(coefText);
  const p = numbers(pointText);
  const u = numbers(dirText);
  for (const part of [c, p, u]) if (part.bad !== undefined) return { error: `"${part.bad}" is not a number.` };
  if (c.values!.length !== 6) return { error: 'Type six numbers a, b, c, d, e, g for f = ax² + bxy + cy² + dx + ey + g.' };
  if (p.values!.length !== 2) return { error: 'Type the point as two numbers x, y.' };
  if (u.values!.length !== 2) return { error: 'Type the direction as two numbers, such as 3, 4.' };
  if ([...c.values!, ...p.values!, ...u.values!].some((v) => Math.abs(v) > DIRDERIV_LIMITS.maxAbs)) return { error: `Keep every number between −${DIRDERIV_LIMITS.maxAbs} and ${DIRDERIV_LIMITS.maxAbs}.` };
  if (c.values!.slice(0, 5).every((v) => v === 0)) return { error: 'With a to e all 0, f is a constant and its gradient is 0 everywhere. Give at least one of a to e.' };
  if (u.values![0] === 0 && u.values![1] === 0) return { error: 'The direction cannot be (0, 0): that points nowhere.' };
  return { values: { coef: c.values as DirDerivInput['coef'], point: p.values as [number, number], dir: u.values as [number, number] } };
}

export function solveDirDeriv(input: DirDerivInput): DirDerivResult {
  const [a, b, c, d, e, g] = input.coef;
  const [x0, y0] = input.point;
  const [u, v] = input.dir;
  const fText = extremaPoly([
    { k: a, v: 'x²' },
    { k: b, v: 'xy' },
    { k: c, v: 'y²' },
    { k: d, v: 'x' },
    { k: e, v: 'y' },
    { k: g, v: '' },
  ]);
  const fxText = extremaPoly([
    { k: 2 * a, v: 'x' },
    { k: b, v: 'y' },
    { k: d, v: '' },
  ]);
  const fyText = extremaPoly([
    { k: b, v: 'x' },
    { k: 2 * c, v: 'y' },
    { k: e, v: '' },
  ]);
  const f0 = extremaValue(input.coef, x0, y0);
  const fx = 2 * a * x0 + b * y0 + d;
  const fy = b * x0 + 2 * c * y0 + e;
  const mag = Math.hypot(fx, fy);
  const len = Math.hypot(u, v);
  const unit: [number, number] = [u / len, v / len];
  const dd = fx * unit[0] + fy * unit[1];
  const flat = mag < EPS;
  const kind: DirDerivKind = flat ? 'stationary' : Math.abs(dd) < EPS * Math.max(1, mag) ? 'level' : dd > 0 ? 'rises' : 'falls';
  const angle = flat ? undefined : (Math.acos(Math.max(-1, Math.min(1, dd / mag))) * 180) / Math.PI;
  const steepest: [number, number] | undefined = flat ? undefined : [fx / mag, fy / mag];
  const along: [number, number] | undefined = flat ? undefined : [-fy / mag, fx / mag];
  const shift = (name: string, at: number) => (at === 0 ? name : `(${name} ${at > 0 ? '−' : '+'} ${sig(Math.abs(at))})`);
  const planeText = `z = ${extremaPoly([
    { k: f0, v: '' },
    { k: fx, v: shift('x', x0) },
    { k: fy, v: shift('y', y0) },
  ])}`;
  const at = vec(x0, y0);
  const steps = [
    `f_x = ${fxText} = ${sig(fx)} and f_y = ${fyText} = ${sig(fy)} at ${at}.`,
    `∇f = ${vec(fx, fy)}, |∇f| = √(${sig(fx * fx)} + ${sig(fy * fy)}) = ${sig(mag)}.`,
    `Unit vector: û = ${vec(u, v)} / ${sig(len)} = ${vec(unit[0], unit[1])}.`,
    `D_û f = ∇f · û = (${sig(fx)})(${sig(unit[0])}) + (${sig(fy)})(${sig(unit[1])}) = ${sig(dd)}.`,
    ...(angle === undefined ? [] : [`Angle between ∇f and û: θ = ${sig(angle)}°, and |∇f| cos θ = ${sig(dd)} again.`]),
    `Tangent plane at ${at}: ${planeText}.`,
  ];
  const answer = flat
    ? `At ${at}, ∇f = (0, 0): a stationary point, so the directional derivative is 0 in every direction.`
    : `At ${at}, ∇f = ${vec(fx, fy)} and the directional derivative along ${vec(u, v)} is ${sig(dd)}: ${
        kind === 'rises' ? 'f rises that way' : kind === 'falls' ? 'f falls that way' : 'that way runs along the level curve, so f does not change at first'
      }. The steepest rise is ${sig(mag)} per unit distance, along ∇f.`;
  return { input, fText, fxText, fyText, f0, fx, fy, mag, unit, dd, ...(angle === undefined ? {} : { angle }), ...(steepest ? { steepest } : {}), ...(along ? { along } : {}), kind, planeText, steps, answer };
}

export interface DirDerivSegment {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

export interface DirDerivPlot {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  n: number;
  /** Cell shade 0 (lowest f in view) … 1 (highest), row by row from the bottom. */
  shade: number[];
  segments: DirDerivSegment[];
  /** The level curve through the point itself. */
  through: DirDerivSegment[];
}

/** A square window centred on the point: shaded cells and contours by marching squares. */
export function dirDerivPlot(res: DirDerivResult, n = 24): DirDerivPlot {
  const half = DIRDERIV_LIMITS.half;
  const [px, py] = res.input.point;
  const x0 = px - half;
  const y0 = py - half;
  const step = (2 * half) / n;
  const f = (x: number, y: number) => extremaValue(res.input.coef, x, y);
  const node: number[][] = [];
  for (let j = 0; j <= n; j++) {
    node.push([]);
    for (let i = 0; i <= n; i++) node[j]!.push(f(x0 + i * step, y0 + j * step));
  }
  const flat = node.flat();
  const lo = Math.min(...flat);
  const hi = Math.max(...flat);
  const span = hi - lo || 1;
  const shade: number[] = [];
  for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) shade.push((f(x0 + (i + 0.5) * step, y0 + (j + 0.5) * step) - lo) / span);
  const trace = (L: number): DirDerivSegment[] => {
    const out: DirDerivSegment[] = [];
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const corners: [number, number, number][] = [
          [i, j, node[j]![i]!],
          [i + 1, j, node[j]![i + 1]!],
          [i + 1, j + 1, node[j + 1]![i + 1]!],
          [i, j + 1, node[j + 1]![i]!],
        ];
        const hits: { x: number; y: number }[] = [];
        for (let k = 0; k < 4; k++) {
          const [ia, ja, va] = corners[k]!;
          const [ib, jb, vb] = corners[(k + 1) % 4]!;
          if ((va < L && vb >= L) || (va >= L && vb < L)) {
            const w = (L - va) / (vb - va);
            hits.push({ x: x0 + (ia + w * (ib - ia)) * step, y: y0 + (ja + w * (jb - ja)) * step });
          }
        }
        for (let k = 0; k + 1 < hits.length; k += 2) out.push({ x1: hits[k]!.x, y1: hits[k]!.y, x2: hits[k + 1]!.x, y2: hits[k + 1]!.y });
      }
    }
    return out;
  };
  const segments = Array.from({ length: 7 }, (_, k) => lo + ((k + 1) / 8) * span).flatMap(trace);
  // Nudge the level a hair so that grid nodes lying exactly on it are still crossed once.
  const through = trace(res.f0 + span * 1e-9);
  return { x0, x1: px + half, y0, y1: py + half, n, shade, segments, through };
}
