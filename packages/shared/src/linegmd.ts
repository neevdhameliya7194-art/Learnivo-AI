/**
 * Inductance and capacitance of a transposed three-phase overhead line, per phase.
 *   GMD = ∛(Dab · Dbc · Dca)
 *   One solid round conductor: GMR for inductance r′ = r·e^(−1/4), for capacitance r.
 *   Bundle of n at the corners of a regular polygon with side d, on a circle of radius A = d / (2 sin(π/n)):
 *     GMR = (n · r · A^(n−1))^(1/n), with r′ in place of r for inductance.
 *   L = 2·10⁻⁷ ln(GMD / GMR_L) H/m,  C = 2πε₀ / ln(GMD / GMR_C) F/m.
 * Deterministic, no AI.
 */

export const LINEGMD_LIMITS = { distance: [0.5, 30], radius: [0.2, 5], side: [10, 100] } as const;
const EPS0 = 8.8541878128e-12;

export interface LineGmdInput {
  /** Distances between phases, in metres. */
  ab: number;
  bc: number;
  ca: number;
  /** Radius of one conductor, in centimetres. */
  radius: number;
  /** Conductors in each phase, and the distance between neighbours in centimetres. */
  bundle: 1 | 2 | 3 | 4;
  side: number;
}

export interface LineGmdFields {
  ab: string;
  bc: string;
  ca: string;
  radius: string;
  bundle: 1 | 2 | 3 | 4;
  side: string;
}

export interface LineGmdRow {
  bundle: number;
  /** Metres. */
  gmrL: number;
  gmrC: number;
  /** mH/km, µF/km, Ω/km at 50 Hz, and Ω. */
  L: number;
  C: number;
  X: number;
  surge: number;
}

export interface LineGmdResult {
  input: LineGmdInput;
  gmd: number;
  now: LineGmdRow;
  /** One to four conductors with the same radius and spacing. */
  rows: LineGmdRow[];
  /** Corners a, b, c for the drawing, in metres; the longest side is flat. */
  corners: { x: number; y: number }[];
  answer: string;
}

export const LINEGMD_EXAMPLES: { label: string; fields: LineGmdFields }[] = [
  { label: 'Flat, 132 kV', fields: { ab: '4', bc: '4', ca: '8', radius: '1', bundle: 1, side: '40' } },
  { label: 'Triangle', fields: { ab: '4', bc: '4', ca: '4', radius: '1', bundle: 1, side: '40' } },
  { label: 'Twin, 400 kV', fields: { ab: '11', bc: '11', ca: '22', radius: '1.6', bundle: 2, side: '45' } },
];

export function fmtLineGmd(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseLineGmd(f: LineGmdFields): { values?: LineGmdInput; error?: string } {
  const read = (s: string) => (/^\d*\.?\d+$/.test(s.trim()) ? Number(s) : NaN);
  const [lo, hi] = LINEGMD_LIMITS.distance;
  const d = [f.ab, f.bc, f.ca].map(read);
  for (const [i, v] of d.entries()) if (!(v >= lo && v <= hi)) return { error: `The distance ${['a–b', 'b–c', 'c–a'][i]} must be a number from ${lo} to ${hi} m.` };
  const [ab, bc, ca] = d as [number, number, number];
  const long = Math.max(ab, bc, ca);
  if (long > ab + bc + ca - long + 1e-9) return { error: `No three points lie like that: ${fmtLineGmd(long)} m is more than the other two distances together.` };
  const radius = read(f.radius);
  if (!(radius >= LINEGMD_LIMITS.radius[0] && radius <= LINEGMD_LIMITS.radius[1])) return { error: `The radius must be a number from ${LINEGMD_LIMITS.radius[0]} to ${LINEGMD_LIMITS.radius[1]} cm.` };
  const side = read(f.side);
  if (!(side >= LINEGMD_LIMITS.side[0] && side <= LINEGMD_LIMITS.side[1])) return { error: `The spacing inside a bundle must be a number from ${LINEGMD_LIMITS.side[0]} to ${LINEGMD_LIMITS.side[1]} cm.` };
  if (side < 4 * radius) return { error: 'The conductors of a bundle are too close: leave at least four radii between them.' };
  if (f.bundle > 1 && Math.min(ab, bc, ca) < (4 * side) / 100) return { error: 'The phases are too close for this bundle: keep them at least four bundle spacings apart.' };
  return { values: { ab, bc, ca, radius, bundle: f.bundle, side } };
}

export function solveLineGmd(input: LineGmdInput): LineGmdResult {
  const { ab, bc, ca, radius, bundle, side } = input;
  const gmd = Math.cbrt(ab * bc * ca);
  const row = (n: number): LineGmdRow => {
    const circle = n > 1 ? side / 100 / (2 * Math.sin(Math.PI / n)) : 1;
    const gmr = (r: number) => (n * r * circle ** (n - 1)) ** (1 / n);
    const gmrL = gmr((radius / 100) * Math.exp(-0.25));
    const gmrC = gmr(radius / 100);
    const l = 2e-7 * Math.log(gmd / gmrL);
    const cap = (2 * Math.PI * EPS0) / Math.log(gmd / gmrC);
    return { bundle: n, gmrL, gmrC, L: l * 1e6, C: cap * 1e9, X: 2 * Math.PI * 50 * l * 1000, surge: Math.sqrt(l / cap) };
  };
  const rows = [1, 2, 3, 4].map(row);
  const now = rows[bundle - 1]!;
  // Draw the longest side flat; the third corner goes above it.
  const long = Math.max(ab, bc, ca);
  const [p, q, top] = long === ca ? [0, 2, 1] : long === ab ? [0, 1, 2] : [1, 2, 0];
  const dist = (i: number, j: number) => (i + j === 1 ? ab : i + j === 2 ? ca : bc);
  const x = (dist(p, top) ** 2 - dist(q, top) ** 2 + long ** 2) / (2 * long);
  const corners = [0, 1, 2].map((i) => (i === p ? { x: 0, y: 0 } : i === q ? { x: long, y: 0 } : { x, y: Math.sqrt(Math.max(0, dist(p, top) ** 2 - x ** 2)) }));
  const answer = `Each phase has ${fmtLineGmd(now.L)} mH and ${fmtLineGmd(now.C)} µF per km. At 50 Hz the reactance is ${fmtLineGmd(now.X)} Ω per km.`;
  return { input, gmd, now, rows, corners, answer };
}
