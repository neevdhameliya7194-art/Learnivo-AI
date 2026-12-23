/**
 * Surface tension: how far a liquid climbs (or sinks) in a narrow tube, between two plates or in
 * a ring-shaped gap, and the extra pressure inside drops and bubbles. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

const G = 9.81;

export type CapillaryShape = 'tube' | 'plates' | 'ring';

export interface CapillaryInput {
  shape: CapillaryShape;
  /** Inside diameter of the tube, gap of the plates, or inside diameter of the outer tube, m. */
  size: number;
  /** Outside diameter of the rod in the middle, m. Only for the ring. */
  rod: number;
  /** Surface tension, N/m. */
  sigma: number;
  /** Contact angle, degrees. */
  angle: number;
  /** Density, kg/m³. */
  rho: number;
}

export interface CapillaryResult {
  input: CapillaryInput;
  /** Rise above the level outside, m. Negative when the liquid is pushed down. */
  h: number;
  /** Pressure just under the curved surface minus that of the air, Pa. */
  dp: number;
  /** √(σ/ρg), the length below which surface tension wins over weight, m. */
  length: number;
  narrow: boolean;
  /** Extra pressure in a drop, and in a soap bubble, as wide as the size, Pa. */
  drop: number;
  bubble: number;
  lines: string[];
  answer: string;
}

const s4 = showPlate;
const mm = (x: number) => s4(x * 1000);

export function parseCapillary(f: { shape: string; size: string; rod: string; sigma: string; angle: string; rho: string }): { values?: CapillaryInput; error?: string } {
  const num = (t: string) => Number(t.trim() || NaN);
  const shape: CapillaryShape = f.shape === 'plates' || f.shape === 'ring' ? f.shape : 'tube';
  const [size, rod, sigma, angle, rho] = [num(f.size), num(f.rod), num(f.sigma), num(f.angle), num(f.rho)];
  if (!(size >= 0.01 && size <= 20)) return { error: `The ${shape === 'plates' ? 'gap' : 'inside diameter'} must be 0.01 to 20 mm.` };
  if (shape === 'ring' && !(rod > 0 && rod < size)) return { error: 'The rod must be thicker than 0 and thinner than the inside of the tube.' };
  if (!(sigma > 0 && sigma <= 2)) return { error: 'The surface tension must be above 0 and at most 2 N/m. Water has about 0.073 N/m.' };
  if (!(angle >= 0 && angle <= 180)) return { error: 'The contact angle must be 0 to 180°.' };
  if (!(rho >= 100 && rho <= 20000)) return { error: 'The density must be 100 to 20000 kg/m³.' };
  return { values: { shape, size: size / 1000, rod: shape === 'ring' ? rod / 1000 : 0, sigma, angle, rho } };
}

export function solveCapillary(input: CapillaryInput): CapillaryResult {
  const { shape, size, rod, sigma, angle, rho } = input;
  // At exactly 90° the cosine should be 0, not a rounding error.
  const cos = angle === 90 ? 0 : Math.cos((angle * Math.PI) / 180);
  // The wetted edge pulls with σ·cos θ for each metre; the lifted column weighs ρ·g·area·h.
  // Edge ÷ area is 4/d for a tube, 2/gap for plates and 4/(D − d) for a ring.
  const across = shape === 'ring' ? size - rod : size;
  const k = shape === 'plates' ? 2 : 4;
  const h = (k * sigma * cos) / (rho * G * across);
  const length = Math.sqrt(sigma / (rho * G));
  const narrow = across <= length;
  const [drop, bubble] = [(4 * sigma) / size, (8 * sigma) / size];
  const what = shape === 'tube' ? `tube of ${mm(size)} mm bore` : shape === 'plates' ? `gap of ${mm(size)} mm between plates` : `ring of ${mm(across / 2)} mm between tube and rod`;
  const rule = shape === 'tube' ? 'h = 4σ cos θ / ρgd' : shape === 'plates' ? 'h = 2σ cos θ / ρgt' : 'h = 4σ cos θ / ρg(D − d)';
  const edge = shape === 'tube' ? 'Edge πd and area πd²/4' : shape === 'plates' ? 'For each metre of plate, edge 2 and area t' : 'Edge π(D + d) and area π(D² − d²)/4';
  const cosText = s4(cos);
  const lines = [
    `The edge of the liquid pulls ${cos < 0 ? 'down' : 'up'} with σ cos θ for each metre: ${s4(sigma)} × ${cosText} = ${s4(sigma * cos)} N/m.`,
    `${edge}. Pull = weight of the column gives ${rule}.`,
    `h = ${k} × ${s4(sigma)} × ${cosText} ÷ (${s4(rho)} × 9.81 × ${s4(across)}) = ${s4(h)} m, or ${mm(h)} mm.`,
    `Just under the curved surface the pressure is ${s4(Math.abs(rho * G * h))} Pa ${h > 0 ? 'below' : h < 0 ? 'above' : 'different from'} that of the air.`,
    narrow
      ? `The ${shape === 'tube' ? 'bore' : 'gap'} is smaller than √(σ/ρg) = ${mm(length)} mm, so the curved surface is close to an arc of a circle and the formula holds well.`
      : `The ${shape === 'tube' ? 'bore' : 'gap'} is larger than √(σ/ρg) = ${mm(length)} mm. The surface is then flat in the middle, and the formula gives only a rough value.`,
    `Of the same liquid, a drop ${mm(size)} mm wide has ${s4(drop)} Pa inside above the air (4σ/d), and a bubble with a thin skin has ${s4(bubble)} Pa (8σ/d), because its skin has two surfaces.`,
  ];
  return {
    input,
    h,
    dp: -rho * G * h,
    length,
    narrow,
    drop,
    bubble,
    lines,
    answer: h === 0 ? `In a ${what} the liquid neither rises nor sinks, because it meets the wall at 90°.` : `In a ${what} the liquid ${h > 0 ? 'rises' : 'sinks'} by ${mm(Math.abs(h))} mm.`,
  };
}
