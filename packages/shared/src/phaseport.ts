/**
 * Phase portrait of two linear differential equations x′ = ax + by, y′ = cx + dy: eigenvalues,
 * the kind of equilibrium at the origin, exact paths from any start, and the straight-line
 * directions. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export interface PhaseInput {
  a: number;
  b: number;
  c: number;
  d: number;
  x0: number;
  y0: number;
}

export type PhaseKind = 'saddle' | 'stable node' | 'unstable node' | 'stable spiral' | 'unstable spiral' | 'centre' | 'line of rest points' | 'shear' | 'rest everywhere';

export interface PhaseResult {
  input: PhaseInput;
  trace: number;
  det: number;
  disc: number;
  /** Real eigenvalues, larger first, or the real and imaginary part of a complex pair. */
  real?: [number, number];
  complex?: { re: number; im: number };
  /** Directions of straight-line paths, unit vectors, in the order of `real`. */
  directions: { value: number; x: number; y: number }[];
  kind: PhaseKind;
  /** Whether paths near the origin stay near, and whether they end there. */
  stability: 'ends at the origin' | 'stays near' | 'runs away';
  lines: string[];
  answer: string;
}

const s4 = showPlate;
const EPS = 1e-9;

/** The exact solution after time t, by the matrix exponential of a 2 × 2 matrix. */
export function phaseAt({ a, b, c, d }: Pick<PhaseInput, 'a' | 'b' | 'c' | 'd'>, x: number, y: number, t: number): [number, number] {
  const m = (a + d) / 2;
  const q = ((a - d) / 2) ** 2 + b * c;
  const w = Math.sqrt(Math.abs(q));
  // e^(At) = e^(mt) (C·I + S·(A − mI)), with C and S from cosh/sinh, cos/sin or 1/t.
  const C = q > EPS ? Math.cosh(w * t) : q < -EPS ? Math.cos(w * t) : 1;
  const S = q > EPS ? Math.sinh(w * t) / w : q < -EPS ? Math.sin(w * t) / w : t;
  const e = Math.exp(m * t);
  return [e * (C * x + S * ((a - m) * x + b * y)), e * (C * y + S * (c * x + (d - m) * y))];
}

export function parsePhase(f: { a: string; b: string; c: string; d: string; x0: string; y0: string }): { values?: PhaseInput; error?: string } {
  const num = (t: string) => Number(t.trim().replace('−', '-') || NaN);
  const [a, b, c, d, x0, y0] = [f.a, f.b, f.c, f.d, f.x0, f.y0].map(num) as [number, number, number, number, number, number];
  if (![a, b, c, d].every((v) => Math.abs(v) <= 10)) return { error: 'The four numbers a, b, c and d must be from −10 to 10.' };
  if (!(Math.abs(x0) <= 5 && Math.abs(y0) <= 5)) return { error: 'The start must lie between −5 and 5 in both directions.' };
  return { values: { a, b, c, d, x0, y0 } };
}

export function solvePhase(input: PhaseInput): PhaseResult {
  const { a, b, c, d, x0, y0 } = input;
  const clean = (v: number) => (Math.abs(v) < EPS ? 0 : v);
  const trace = clean(a + d);
  const det = clean(a * d - b * c);
  const disc = clean(trace * trace - 4 * det);
  const root = Math.sqrt(Math.abs(disc));
  const real: [number, number] | undefined = disc >= 0 ? [clean((trace + root) / 2), clean((trace - root) / 2)] : undefined;
  const complex = disc < 0 ? { re: trace / 2, im: root / 2 } : undefined;
  const scalar = !clean(b) && !clean(c) && !clean(a - d);

  const directions: PhaseResult['directions'] = [];
  if (real && !scalar)
    for (const value of real[0] === real[1] ? [real[0]] : real) {
      // A row of (A − λI) that is not zero gives the direction.
      const [p, q] = Math.hypot(a - value, b) >= Math.hypot(c, d - value) ? [-b, a - value] : [-(d - value), c];
      const len = Math.hypot(p, q);
      const sign = p < -EPS || (Math.abs(p) < EPS && q < 0) ? -1 : 1;
      directions.push({ value, x: clean((sign * p) / len), y: clean((sign * q) / len) });
    }

  const kind: PhaseKind = complex
    ? complex.re === 0
      ? 'centre'
      : complex.re < 0
        ? 'stable spiral'
        : 'unstable spiral'
    : det < 0
      ? 'saddle'
      : det > 0
        ? trace < 0
          ? 'stable node'
          : 'unstable node'
        : scalar
          ? 'rest everywhere'
          : trace === 0
            ? 'shear'
            : 'line of rest points';
  const stability = kind === 'stable node' || kind === 'stable spiral' ? 'ends at the origin' : kind === 'centre' || kind === 'rest everywhere' || (kind === 'line of rest points' && trace < 0) ? 'stays near' : 'runs away';

  const minus = (v: number) => (v < 0 ? `− ${s4(-v)}` : `+ ${s4(v)}`);
  const vec = (v: { x: number; y: number }) => {
    // Shown with its larger part equal to 1.
    const big = Math.abs(v.x) >= Math.abs(v.y) ? v.x : v.y;
    return `(${s4(v.x / big)}, ${s4(v.y / big)})`;
  };
  const why: Record<PhaseKind, string> = {
    saddle: 'One eigenvalue is positive and one is negative: paths come in along one line and leave along the other.',
    'stable node': 'Both eigenvalues are negative: every path runs into the origin without winding round it.',
    'unstable node': 'Both eigenvalues are positive: every path leaves the origin without winding round it.',
    'stable spiral': 'The eigenvalues are complex with a negative real part: paths wind into the origin.',
    'unstable spiral': 'The eigenvalues are complex with a positive real part: paths wind outwards.',
    centre: 'The eigenvalues are purely imaginary: paths are closed ellipses.',
    'line of rest points': `One eigenvalue is 0: every point on one line stays still, and the other paths are straight lines ${trace < 0 ? 'towards' : 'away from'} it.`,
    shear: 'Both eigenvalues are 0, but the matrix is not: one line stays still and the other points slide along it for ever.',
    'rest everywhere': 'Every number is 0, so nothing moves.',
  };
  const lines = [
    `Trace: a + d = ${s4(trace)}. Determinant: ad − bc = ${s4(det)}.`,
    `λ²${trace ? ` ${minus(-trace)}λ` : ''}${det ? ` ${minus(det)}` : ''} = 0, with discriminant trace² − 4 × determinant = ${s4(disc)}.`,
    complex ? `λ = ${complex.re ? `${s4(complex.re)} ± ` : '±'}${s4(complex.im) === '1' ? '' : s4(complex.im)}i.` : real![0] === real![1] ? `λ = ${s4(real![0])}, twice.` : `λ₁ = ${s4(real![0])} and λ₂ = ${s4(real![1])}.`,
    why[kind],
  ];
  if (complex) lines.push(`One turn round the origin takes 2π ÷ ${s4(complex.im)} = ${s4((2 * Math.PI) / complex.im)}, ${c > 0 ? 'anticlockwise' : 'clockwise'}.${complex.re ? ` In that time the distance is multiplied by ${s4(Math.exp((complex.re * 2 * Math.PI) / complex.im))}.` : ''}`);
  else if (scalar) lines.push(det === 0 ? 'Every point is a point of rest.' : 'Every direction is a straight-line path, because the matrix is a multiple of the identity.');
  else lines.push(`Straight-line ${directions.length > 1 ? 'paths' : 'path'}: ${directions.map((v) => `along ${vec(v)} for λ = ${s4(v.value)}${v.value ? '' : ' (points of rest)'}`).join(', and ')}.`);
  const [x1, y1] = phaseAt(input, x0, y0, 1);
  lines.push(`From (${s4(x0)}, ${s4(y0)}) the path is at (${s4(clean(x1))}, ${s4(clean(y1))}) after t = 1.`);
  const name: Record<PhaseKind, string> = {
    saddle: 'a saddle',
    'stable node': 'a stable node',
    'unstable node': 'an unstable node',
    'stable spiral': 'a stable spiral',
    'unstable spiral': 'an unstable spiral',
    centre: 'a centre',
    'line of rest points': 'on a whole line of rest points',
    shear: 'on a whole line of rest points',
    'rest everywhere': 'at rest, like every other point',
  };
  const end = kind === 'shear' ? 'Points off that line slide along it for ever.' : { 'ends at the origin': 'Every path ends there.', 'stays near': 'Paths stay near, but do not end there.', 'runs away': kind === 'saddle' ? 'Almost every path runs away.' : 'Paths run away.' }[stability];
  return { input, trace, det, disc, real, complex, directions, kind, stability, lines, answer: `The origin is ${name[kind]}. ${kind === 'rest everywhere' ? 'Nothing moves.' : end}` };
}
