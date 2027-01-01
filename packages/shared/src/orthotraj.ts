/**
 * Orthogonal trajectories: the curves that cross every curve of a family at a right angle.
 * Find dy/dx of the family without its constant, replace it by −dx/dy, and solve again.
 *   y = c·xⁿ        dy/dx = n·y/x              x² + n·y² = k
 *   y = c·e^(ax)    dy/dx = a·y                y² = k − 2x/a
 *   x² + y² = c·x   dy/dx = (y² − x²)/(2xy)    x² + y² = k·y
 * Deterministic, no AI.
 */

export type OrthoKind = 'power' | 'exp' | 'circle';

export interface OrthoInput {
  kind: OrthoKind;
  /** n for the power family, a for the exponential one; not used for circles. */
  p: number;
  x: number;
  y: number;
}

export interface OrthoResult {
  input: OrthoInput;
  family: string;
  other: string;
  /** Constant of each curve through the point. */
  c: number;
  k: number;
  curve: string;
  crossing: string;
  /** Slope of each curve at the point; null when it is vertical. */
  m1: number | null;
  m2: number | null;
  steps: string[];
  answer: string;
}

export const ORTHO_KINDS: { id: OrthoKind; label: string }[] = [
  { id: 'power', label: 'y = c·xⁿ' },
  { id: 'exp', label: 'y = c·e^(ax)' },
  { id: 'circle', label: 'x² + y² = c·x' },
];

export const ORTHO_EXAMPLES: { label: string; kind: OrthoKind; p: string; x: string; y: string }[] = [
  { label: 'Parabolas', kind: 'power', p: '2', x: '1', y: '2' },
  { label: 'Straight lines', kind: 'power', p: '1', x: '3', y: '2' },
  { label: 'Hyperbolas xy = c', kind: 'power', p: '-1', x: '2', y: '1' },
  { label: 'Exponentials', kind: 'exp', p: '0.5', x: '1', y: '2' },
  { label: 'Circles', kind: 'circle', p: '1', x: '3', y: '1' },
];

export function fmtOrtho(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Factor in front of a letter: nothing for 1, a minus for −1. */
const times = (v: number, rest: string) => (fmtOrtho(v) === '1' ? rest : fmtOrtho(v) === '−1' ? `−${rest}` : `${fmtOrtho(v)}${rest}`);
const plus = (v: number, rest: string) => `${v < 0 ? '−' : '+'} ${times(Math.abs(v), rest)}`;

const SUP: Record<string, string> = { '0': '⁰', '1': '¹', '2': '²', '3': '³', '4': '⁴', '5': '⁵', '6': '⁶', '7': '⁷', '8': '⁸', '9': '⁹', '.': '·', '−': '⁻' };
const power = (p: number) => (p === 1 ? 'x' : Number.isInteger(p) ? `x${[...fmtOrtho(p)].map((ch) => SUP[ch]).join('')}` : `x^(${fmtOrtho(p)})`);

/** Direction of the family's curve at a point; the crossing curve is this turned by 90°. */
export function orthoDir(kind: OrthoKind, p: number, x: number, y: number): [number, number] {
  if (kind === 'power') return [x, p * y];
  if (kind === 'exp') return [1, p * y];
  return [2 * x * y, y * y - x * x];
}

export function parseOrtho(t: { kind: OrthoKind; p: string; x: string; y: string }): { values?: OrthoInput; error?: string } {
  const n = (s: string) => (/^-?(\d+\.?\d*|\.\d+)$/.test(s.trim().replace('−', '-')) ? Number(s.trim().replace('−', '-')) : NaN);
  const p = t.kind === 'circle' ? 1 : n(t.p);
  if (t.kind === 'power' && !(Math.abs(p) >= 0.25 && Math.abs(p) <= 5)) return { error: 'The power n is from 0.25 to 5, or from −5 to −0.25.' };
  if (t.kind === 'exp' && !(Math.abs(p) >= 0.1 && Math.abs(p) <= 3)) return { error: 'The rate a is from 0.1 to 3, or from −3 to −0.1.' };
  const [x, y] = [n(t.x), n(t.y)];
  if (!(Math.abs(x) <= 5 && Math.abs(y) <= 5)) return { error: 'The point has x and y from −5 to 5.' };
  if (y === 0) return { error: 'Choose a point with y different from 0.' };
  if (x === 0 && t.kind !== 'exp') return { error: 'Choose a point with x different from 0.' };
  if (t.kind === 'power' && x < 0 && !Number.isInteger(p)) return { error: 'With a fractional power, x must be positive.' };
  return { values: { kind: t.kind, p, x, y } };
}

export function solveOrtho(input: OrthoInput): OrthoResult {
  const { kind, p, x, y } = input;
  const f = fmtOrtho;
  const [dx, dy] = orthoDir(kind, p, x, y);
  const m1 = Math.abs(dx) < 1e-12 ? null : dy / dx;
  const m2 = Math.abs(dy) < 1e-12 ? null : -dx / dy;
  let r: Pick<OrthoResult, 'family' | 'other' | 'c' | 'k' | 'curve' | 'crossing' | 'steps'>;
  if (kind === 'power') {
    const c = y / x ** p;
    const k = x * x + p * y * y;
    const left = `x² ${plus(p, 'y²')}`;
    r = {
      family: `y = c·${power(p)}`,
      other: `${left} = k`,
      c,
      k,
      curve: `y = ${times(c, power(p))}`,
      crossing: `${left} = ${f(k)}`,
      steps: [`Differentiate: dy/dx = ${p === 1 ? 'c' : `${times(p, `c·${p === 2 ? 'x' : `x^(${f(p - 1)})`}`)}`}. Since c = y ÷ ${power(p)}, dy/dx = ${times(p, 'y/x')}.`, `Turn by 90°: dy/dx = −x ÷ ${p === 1 ? 'y' : `(${times(p, 'y')})`}.`, `Separate: ${times(p, 'y')} dy = −x dx. Integrate: ${left} = k.`],
    };
  } else if (kind === 'exp') {
    const c = y / Math.exp(p * x);
    const k = y * y + (2 * x) / p;
    const right = (s: string) => `${s} ${plus(-2 / p, 'x')}`;
    r = {
      family: `y = c·e^(${times(p, 'x')})`,
      other: `y² = ${right('k')}`,
      c,
      k,
      curve: `y = ${f(c) === '1' || f(c) === '−1' ? times(c, '') : `${f(c)}·`}e^(${times(p, 'x')})`,
      crossing: `y² = ${right(f(k))}`,
      steps: [`Differentiate: dy/dx = ${times(p, `c·e^(${times(p, 'x')})`)} = ${times(p, 'y')}. The constant is gone.`, `Turn by 90°: dy/dx = −1 ÷ ${p === 1 ? 'y' : `(${times(p, 'y')})`}.`, `Separate: ${times(p, 'y')} dy = −dx. Integrate: y² = ${right('k')}.`],
    };
  } else {
    const s = x * x + y * y;
    r = {
      family: 'x² + y² = c·x',
      other: 'x² + y² = k·y',
      c: s / x,
      k: s / y,
      curve: `x² + y² = ${times(s / x, 'x')}`,
      crossing: `x² + y² = ${times(s / y, 'y')}`,
      steps: ['Differentiate: 2x + 2y·dy/dx = c. Since c = (x² + y²) ÷ x, dy/dx = (y² − x²) ÷ (2xy).', 'Turn by 90°: dy/dx = 2xy ÷ (x² − y²).', 'This is the first equation with x and y exchanged, so its solution is x² + y² = k·y.'],
    };
  }
  const slope = m1 === null ? 'One tangent is vertical and the other is level.' : m2 === null ? 'One tangent is level and the other is vertical.' : `Slopes ${f(m1)} and ${f(m2)}, product −1.`;
  return { input, ...r, m1, m2, answer: `At (${f(x)}, ${f(y)}), ${r.curve} meets ${r.crossing} at a right angle. ${slope}` };
}

/** One curve through a point, followed both ways to the edge of the square −size … size. */
export function orthoTrace(input: Pick<OrthoInput, 'kind' | 'p'>, from: [number, number], turned: boolean, size: number): [number, number][] {
  const h = size / 100;
  const dir = (x: number, y: number): [number, number] | null => {
    const [a, b] = orthoDir(input.kind, input.p, x, y);
    const len = Math.hypot(a, b);
    if (len < 1e-9) return null;
    return turned ? [-b / len, a / len] : [a / len, b / len];
  };
  const walk = (sign: number) => {
    const out: [number, number][] = [];
    let [x, y] = from;
    for (let i = 0; i < 1200; i++) {
      const k1 = dir(x, y);
      const k2 = k1 && dir(x + (sign * h * k1[0]) / 2, y + (sign * h * k1[1]) / 2);
      const k3 = k2 && dir(x + (sign * h * k2[0]) / 2, y + (sign * h * k2[1]) / 2);
      const k4 = k3 && dir(x + sign * h * k3[0], y + sign * h * k3[1]);
      if (!k1 || !k2 || !k3 || !k4) break;
      const [nx, ny] = [x + (sign * h * (k1[0] + 2 * k2[0] + 2 * k3[0] + k4[0])) / 6, y + (sign * h * (k1[1] + 2 * k2[1] + 2 * k3[1] + k4[1])) / 6];
      // All curves of a family run together at the origin: stop there.
      if (Math.abs(nx) > size || Math.abs(ny) > size || (input.kind !== 'exp' && Math.hypot(nx, ny) < 2 * h)) break;
      [x, y] = [nx, ny];
      out.push([x, y]);
      if (i > 5 && Math.hypot(x - from[0], y - from[1]) < h * 0.9) break;
    }
    return out;
  };
  const ahead = walk(1);
  const closed = ahead.length > 6 && Math.hypot(ahead.at(-1)![0] - from[0], ahead.at(-1)![1] - from[1]) < h;
  return closed ? [from, ...ahead, from] : [...walk(-1).reverse(), from, ...ahead];
}
