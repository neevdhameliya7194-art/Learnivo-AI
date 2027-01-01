/**
 * A cable hung between two supports that may differ in height. Under a load spread evenly along
 * the span (a bridge deck) it is a parabola; under its own weight, spread evenly along the cable,
 * it is a catenary. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export type CableKind = 'parabola' | 'catenary';

export interface CableInput {
  kind: CableKind;
  /** Horizontal distance between the supports, m. */
  span: number;
  /** Depth of the lowest point below the left and the right support, m. */
  dipA: number;
  dipB: number;
  /** Load, kN for each metre of span (parabola) or of cable (catenary). */
  w: number;
}

export interface CableResult {
  input: CableInput;
  /** Horizontal distance from the lowest point to each support, m. */
  a: number;
  b: number;
  /** Horizontal pull, the same everywhere and the smallest tension, kN. */
  h: number;
  /** Vertical force on each support, kN. */
  va: number;
  vb: number;
  /** Tension at each support, kN. */
  ta: number;
  tb: number;
  /** Slope at each support, degrees. */
  angleA: number;
  angleB: number;
  length: number;
  lines: string[];
  answer: string;
}

const s4 = showPlate;

export function parseCable(f: { kind: string; span: string; dipA: string; dipB: string; w: string }): { values?: CableInput; error?: string } {
  const num = (t: string) => Number(t.trim() || NaN);
  const [span, dipA, dipB, w] = [num(f.span), num(f.dipA), num(f.dipB), num(f.w)];
  if (!(span >= 1 && span <= 5000)) return { error: 'The span must be 1 to 5000 m.' };
  if (!(dipA >= 0 && dipB >= 0)) return { error: 'Each dip must be a number, 0 or more, measured down from the support.' };
  if (dipA === 0 && dipB === 0) return { error: 'A loaded cable cannot be straight and level. Give at least one dip above 0.' };
  if (Math.max(dipA, dipB) < span / 200 || Math.max(dipA, dipB) > span) return { error: 'The larger dip must be between 1/200 of the span and the whole span.' };
  if (!(w > 0 && w <= 1000)) return { error: 'The load must be above 0 and at most 1000 kN/m.' };
  return { values: { kind: f.kind === 'catenary' ? 'catenary' : 'parabola', span, dipA, dipB, w } };
}

/** Height of the cable above its lowest point, at a horizontal distance x from that point. */
export function cableHeight(r: CableResult, x: number): number {
  const { kind, w } = r.input;
  const c = r.h / w;
  return kind === 'parabola' ? (x * x) / (2 * c) : c * (Math.cosh(x / c) - 1);
}

export function solveCable(input: CableInput): CableResult {
  const { kind, span, dipA, dipB, w } = input;
  let [a, b, h, va, vb, length] = [0, 0, 0, 0, 0, 0];
  if (kind === 'parabola') {
    // Both halves share H = w·x²/(2·dip), so the distances go as the roots of the dips.
    a = (span * Math.sqrt(dipA)) / (Math.sqrt(dipA) + Math.sqrt(dipB));
    b = span - a;
    h = a > b ? (w * a * a) / (2 * dipA) : (w * b * b) / (2 * dipB);
    [va, vb] = [w * a, w * b];
    const c = h / w;
    const arc = (x: number) => (x * Math.sqrt(1 + (x / c) ** 2) + c * Math.asinh(x / c)) / 2;
    length = arc(a) + arc(b);
  } else {
    // y = c·cosh(x/c): the distance for a dip d is c·arcosh(1 + d/c). Halve the interval for c.
    const reach = (c: number, d: number) => c * Math.acosh(1 + d / c);
    let [lo, hi] = [1e-6 * span, 1e6 * span];
    for (let i = 0; i < 200; i++) {
      const mid = Math.sqrt(lo * hi);
      if (reach(mid, dipA) + reach(mid, dipB) < span) lo = mid;
      else hi = mid;
    }
    const c = Math.sqrt(lo * hi);
    a = reach(c, dipA);
    b = span - a;
    h = w * c;
    const arc = (d: number) => Math.sqrt(d * d + 2 * c * d);
    [va, vb] = [w * arc(dipA), w * arc(dipB)];
    length = arc(dipA) + arc(dipB);
  }
  const [ta, tb] = [Math.hypot(h, va), Math.hypot(h, vb)];
  const deg = (v: number) => (Math.atan2(v, h) * 180) / Math.PI;
  const level = dipA === dipB;
  const most = Math.max(ta, tb);
  const where = level ? 'at both supports' : ta > tb ? 'at the left support' : 'at the right support';
  const lines =
    kind === 'parabola'
      ? [
          level ? `Equal heights: the lowest point is in the middle, ${s4(a)} m from each support.` : `Lowest point: a : b = √${s4(dipA)} : √${s4(dipB)}, so it is ${s4(a)} m from the left support and ${s4(b)} m from the right one.`,
          level ? `Horizontal pull: H = wL²/8d = ${s4(w)} × ${s4(span)}² ÷ (8 × ${s4(dipA)}) = ${s4(h)} kN.` : `Horizontal pull: H = wx²/2d = ${s4(w)} × ${s4(Math.max(a, b))}² ÷ (2 × ${s4(Math.max(dipA, dipB))}) = ${s4(h)} kN.`,
          `Vertical forces: each support carries the deck from itself to the lowest point: ${s4(w)} × ${s4(a)} = ${s4(va)} kN on the left and ${s4(vb)} kN on the right.`,
          `Tension: T = √(H² + V²) = ${s4(ta)} kN on the left and ${s4(tb)} kN on the right.`,
        ]
      : [
          `Shape: y = c·cosh(x/c). The span fits when c·arcosh(1 + ${s4(dipA)}/c) + c·arcosh(1 + ${s4(dipB)}/c) = ${s4(span)}. By trial, c = ${s4(h / w)} m.`,
          level ? `The lowest point is in the middle, ${s4(a)} m from each support.` : `The lowest point is ${s4(a)} m from the left support and ${s4(b)} m from the right one.`,
          `Horizontal pull: H = w·c = ${s4(w)} × ${s4(h / w)} = ${s4(h)} kN.`,
          `Tension: T = H + w × dip = ${s4(ta)} kN on the left and ${s4(tb)} kN on the right. The vertical forces are ${s4(va)} kN and ${s4(vb)} kN.`,
        ];
  lines.push(
    `Slope at the supports: ${s4(deg(va))}° on the left and ${s4(deg(vb))}° on the right.`,
    `Length of the cable: ${s4(length)} m, which is ${s4((length / span - 1) * 100)}% more than the span.`,
  );
  return {
    input,
    a,
    b,
    h,
    va,
    vb,
    ta,
    tb,
    angleA: deg(va),
    angleB: deg(vb),
    length,
    lines,
    answer: `The cable pulls hardest ${where}, with ${s4(most)} kN. The horizontal part is ${s4(h)} kN everywhere.`,
  };
}
