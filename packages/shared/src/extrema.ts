/**
 * Maxima and minima of a function of two variables, for the quadratic
 *   f(x, y) = ax² + bxy + cy² + dx + ey + g.
 * Stationary point from f_x = f_y = 0, classified by the second-derivative test
 * (r = f_xx, s = f_xy, t = f_yy, rt − s²), and optionally the extremum on a line px + qy = r
 * by a Lagrange multiplier, checked with the bordered Hessian. Deterministic, no AI.
 */

export const EXTREMA_LIMITS = { maxAbs: 1000 } as const;

export interface ExtremaInput {
  /** a, b, c, d, e, g */
  coef: [number, number, number, number, number, number];
  /** p, q, r for the constraint px + qy = r, if any. */
  line?: [number, number, number];
}

export type ExtremaKind = 'min' | 'max' | 'saddle' | 'none' | 'line';
export type ExtremaLineKind = 'min' | 'max' | 'constant' | 'none';

export interface ExtremaPoint {
  x: number;
  y: number;
  f: number;
}

export interface ExtremaConstrained {
  text: string;
  kind: ExtremaLineKind;
  point?: ExtremaPoint;
  lambda?: number;
  /** Bordered Hessian determinant |0 p q; p r s; q s t|. */
  bordered: number;
}

export interface ExtremaResult {
  input: ExtremaInput;
  fText: string;
  fxText: string;
  fyText: string;
  r: number;
  s: number;
  t: number;
  /** rt − s² */
  disc: number;
  kind: ExtremaKind;
  point?: ExtremaPoint;
  constrained?: ExtremaConstrained;
  answer: string;
}

const EPS = 1e-9;
const sig = (v: number) => (Math.abs(v) < 5e-10 ? '0' : String(Number(v.toPrecision(4))).replace('-', '−'));
const pt = (p: { x: number; y: number }) => `(${sig(p.x)}, ${sig(p.y)})`;

function num(text: string): number | undefined {
  const t = text.trim().replace(/[−–]/g, '-');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return undefined;
  return Number(t);
}

function numbers(text: string): { values?: number[]; bad?: string } {
  const parts = text
    .split(/[\s,;]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  const values: number[] = [];
  for (const p of parts) {
    const v = num(p);
    if (v === undefined) return { bad: p };
    values.push(v);
  }
  return { values };
}

/** A linear combination like "x² − 4x + 13" with "−" for negatives; terms with a zero coefficient are left out. */
export function extremaPoly(terms: { k: number; v: string }[]): string {
  let out = '';
  for (const { k, v } of terms) {
    if (Math.abs(k) < EPS) continue;
    const mag = Math.abs(k);
    const body = v ? `${Math.abs(mag - 1) < EPS ? '' : sig(mag)}${v}` : sig(mag);
    out += out ? (k < 0 ? ` − ${body}` : ` + ${body}`) : k < 0 ? `−${body}` : body;
  }
  return out || '0';
}

export function parseExtrema(coefText: string, lineText: string): { values?: ExtremaInput; error?: string } {
  const c = numbers(coefText);
  if (c.bad !== undefined) return { error: `"${c.bad}" is not a number.` };
  if (c.values!.length !== 6) return { error: 'Type six numbers a, b, c, d, e, g for f = ax² + bxy + cy² + dx + ey + g.' };
  const l = numbers(lineText);
  if (l.bad !== undefined) return { error: `"${l.bad}" is not a number.` };
  if (l.values!.length !== 0 && l.values!.length !== 3) return { error: 'Leave the constraint empty, or type three numbers p, q, r for px + qy = r.' };
  const all = [...c.values!, ...l.values!];
  if (all.some((v) => Math.abs(v) > EXTREMA_LIMITS.maxAbs)) return { error: `Keep every number between −${EXTREMA_LIMITS.maxAbs} and ${EXTREMA_LIMITS.maxAbs}.` };
  const [a, b, cc] = c.values!;
  if (a === 0 && b === 0 && cc === 0) return { error: 'With a = b = c = 0, f is a flat plane with no maximum or minimum. Give at least one of a, b, c.' };
  if (l.values!.length === 3 && l.values![0] === 0 && l.values![1] === 0) return { error: 'In px + qy = r, p and q cannot both be 0.' };
  return {
    values: {
      coef: c.values as ExtremaInput['coef'],
      ...(l.values!.length === 3 ? { line: l.values as [number, number, number] } : {}),
    },
  };
}

export function extremaValue(coef: ExtremaInput['coef'], x: number, y: number): number {
  const [a, b, c, d, e, g] = coef;
  return a * x * x + b * x * y + c * y * y + d * x + e * y + g;
}

export function solveExtrema(input: ExtremaInput): ExtremaResult {
  const { coef } = input;
  const [a, b, c, d, e] = coef;
  const r = 2 * a;
  const s = b;
  const t = 2 * c;
  const disc = r * t - s * s;
  const scale = Math.max(1, Math.abs(r * t), s * s);
  const fText = extremaPoly([
    { k: a, v: 'x²' },
    { k: b, v: 'xy' },
    { k: c, v: 'y²' },
    { k: d, v: 'x' },
    { k: e, v: 'y' },
    { k: coef[5], v: '' },
  ]);
  const fxText = extremaPoly([
    { k: r, v: 'x' },
    { k: s, v: 'y' },
    { k: d, v: '' },
  ]);
  const fyText = extremaPoly([
    { k: s, v: 'x' },
    { k: t, v: 'y' },
    { k: e, v: '' },
  ]);

  let kind: ExtremaKind;
  let point: ExtremaPoint | undefined;
  let main: string;
  if (Math.abs(disc) > EPS * scale) {
    // Cramer's rule on r x + s y = −d, s x + t y = −e.
    const x = (-d * t + e * s) / disc;
    const y = (-e * r + d * s) / disc;
    point = { x, y, f: extremaValue(coef, x, y) };
    if (disc < 0) {
      kind = 'saddle';
      main = `Saddle point at ${pt(point)} with f = ${sig(point.f)}: rt − s² = ${sig(disc)} < 0, so it is neither a maximum nor a minimum.`;
    } else {
      kind = r > 0 ? 'min' : 'max';
      main = `${kind === 'min' ? 'Minimum' : 'Maximum'} f = ${sig(point.f)} at ${pt(point)}: rt − s² = ${sig(disc)} > 0 and r = ${sig(r)} ${kind === 'min' ? '>' : '<'} 0.`;
    }
  } else {
    // Singular: the two equations are parallel. They agree (a line of stationary points) or never meet.
    // The coefficient matrix has rank 1 (a, b, c are not all 0), so the system is consistent
    // exactly when the augmented rows (r, s | −d) and (s, t | −e) are parallel too.
    const m1 = r * e - s * d;
    const m2 = s * e - t * d;
    const mscale = Math.max(1, Math.abs(r * e), Math.abs(s * d), Math.abs(s * e), Math.abs(t * d));
    const consistent = Math.abs(m1) < EPS * mscale && Math.abs(m2) < EPS * mscale;
    kind = consistent ? 'line' : 'none';
    main = consistent
      ? 'rt − s² = 0 and f_x = f_y = 0 along a whole line of points, so the second-derivative test cannot decide.'
      : 'No stationary point: rt − s² = 0 and f_x = 0, f_y = 0 never hold together, so f has no maximum or minimum.';
  }

  let constrained: ExtremaConstrained | undefined;
  if (input.line) {
    const [p, q, k] = input.line;
    const text = `${extremaPoly([
      { k: p, v: 'x' },
      { k: q, v: 'y' },
    ])} = ${sig(k)}`;
    const nn = p * p + q * q;
    const x0 = (p * k) / nn;
    const y0 = (q * k) / nn;
    // Along the line: x = x0 − q u, y = y0 + p u, so f = A u² + B u + C.
    const A = a * q * q - b * p * q + c * p * p;
    const fx0 = r * x0 + s * y0 + d;
    const fy0 = s * x0 + t * y0 + e;
    const B = -q * fx0 + p * fy0;
    const bordered = -2 * A || 0;
    const lscale = Math.max(1, Math.abs(a * q * q), Math.abs(b * p * q), Math.abs(c * p * p));
    let lk: ExtremaLineKind;
    let lp: ExtremaPoint | undefined;
    let lambda: number | undefined;
    let say: string;
    if (Math.abs(A) > EPS * lscale) {
      const u = -B / (2 * A);
      const x = x0 - q * u;
      const y = y0 + p * u;
      lp = { x, y, f: extremaValue(coef, x, y) };
      lambda = ((r * x + s * y + d) * p + (s * x + t * y + e) * q) / nn;
      lk = A > 0 ? 'min' : 'max';
      say = `On ${text}, ${lk === 'min' ? 'minimum' : 'maximum'} f = ${sig(lp.f)} at ${pt(lp)} with λ = ${sig(lambda)}.`;
    } else if (Math.abs(B) < EPS * Math.max(1, Math.abs(fx0 * q), Math.abs(fy0 * p))) {
      lk = 'constant';
      say = `On ${text}, f has the same value ${sig(extremaValue(coef, x0, y0))} everywhere.`;
    } else {
      lk = 'none';
      say = `On ${text}, f keeps rising one way and falling the other, so it has no maximum or minimum there.`;
    }
    constrained = { text, kind: lk, bordered, ...(lp ? { point: lp } : {}), ...(lambda !== undefined ? { lambda } : {}) };
    main = `${main} ${say}`;
  }

  return { input, fText, fxText, fyText, r, s, t, disc, kind, ...(point ? { point } : {}), ...(constrained ? { constrained } : {}), answer: main };
}

export interface ExtremaPlot {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
  n: number;
  /** Cell shade 0 (lowest f in view) … 1 (highest), row by row from the bottom. */
  shade: number[];
  levels: number[];
  segments: { x1: number; y1: number; x2: number; y2: number }[];
  line?: { x1: number; y1: number; x2: number; y2: number };
}

function nice(v: number): number {
  const p = 10 ** Math.floor(Math.log10(v));
  for (const m of [1, 2, 2.5, 5, 10]) if (m * p >= v - 1e-12) return m * p;
  return 10 * p;
}

/** A square window around the points of interest, shaded cells and contour segments by marching squares. */
export function extremaPlot(res: ExtremaResult, n = 24): ExtremaPlot {
  const pts: { x: number; y: number }[] = [res.point, res.constrained?.point].filter((p): p is ExtremaPoint => !!p);
  if (res.input.line && !res.constrained?.point) {
    // No extremum on the line: keep the point of the line nearest the origin in view.
    const [p, q, k] = res.input.line;
    pts.push({ x: (p * k) / (p * p + q * q), y: (q * k) / (p * p + q * q) });
  }
  const xs = pts.length ? pts.map((p) => p.x) : [0];
  const ys = pts.length ? pts.map((p) => p.y) : [0];
  const cx = (Math.min(...xs) + Math.max(...xs)) / 2;
  const cy = (Math.min(...ys) + Math.max(...ys)) / 2;
  const half = nice(Math.max(2, 1.4 * Math.max(Math.max(...xs) - cx, Math.max(...ys) - cy) + 1));
  const x0 = cx - half;
  const y0 = cy - half;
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
  const levels = Array.from({ length: 7 }, (_, k) => lo + ((k + 1) / 8) * span);
  if (res.kind === 'saddle' && res.point) levels.push(res.point.f);
  const segments: ExtremaPlot['segments'] = [];
  for (const L of levels) {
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
        for (let k = 0; k + 1 < hits.length; k += 2) segments.push({ x1: hits[k]!.x, y1: hits[k]!.y, x2: hits[k + 1]!.x, y2: hits[k + 1]!.y });
      }
    }
  }
  let line: ExtremaPlot['line'];
  if (res.input.line) {
    const [p, q, k] = res.input.line;
    const x1 = x0 + 2 * half;
    const y1 = y0 + 2 * half;
    const cand: { x: number; y: number }[] = [];
    if (Math.abs(q) > EPS) for (const x of [x0, x1]) cand.push({ x, y: (k - p * x) / q });
    if (Math.abs(p) > EPS) for (const y of [y0, y1]) cand.push({ x: (k - q * y) / p, y });
    const inside = cand.filter((c) => c.x >= x0 - 1e-9 && c.x <= x1 + 1e-9 && c.y >= y0 - 1e-9 && c.y <= y1 + 1e-9);
    if (inside.length >= 2) {
      inside.sort((u, v) => u.x - v.x || u.y - v.y);
      const a = inside[0]!;
      const b = inside[inside.length - 1]!;
      line = { x1: a.x, y1: a.y, x2: b.x, y2: b.y };
    }
  }
  return { x0, x1: x0 + 2 * half, y0, y1: y0 + 2 * half, n, shade, levels, segments, ...(line ? { line } : {}) };
}
