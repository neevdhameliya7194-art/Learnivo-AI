/**
 * Impact of a water jet on a flat plate or a curved vane, held still, moving away as a single
 * plate, or as a series of plates on a wheel. Force in the jet direction from the momentum
 * equation, work done per second, efficiency against the jet's kinetic energy, and the plate
 * speed that gives the most efficiency. Deterministic, no AI.
 */

export type JetShape = 'flat' | 'curved';
export type JetMotion = 'still' | 'single' | 'series';
export const JET_SHAPES: { id: JetShape; name: string }[] = [
  { id: 'flat', name: 'Flat plate, normal to the jet' },
  { id: 'curved', name: 'Curved vane' },
];
export const JET_MOTIONS: { id: JetMotion; name: string }[] = [
  { id: 'still', name: 'Held still' },
  { id: 'single', name: 'One plate moving' },
  { id: 'series', name: 'Series of plates (wheel)' },
];
export const JET_LIMITS = { maxD: 2000, maxV: 500, minAngle: 1, maxAngle: 180 } as const;

export interface JetInput {
  shape: JetShape;
  motion: JetMotion;
  /** Jet diameter, mm. */
  d: number;
  /** Jet velocity, m/s. */
  v: number;
  /** Plate velocity in the jet direction, m/s (0 when still). */
  u: number;
  /** Angle the jet is turned through, degrees (90 for a flat plate). */
  angle: number;
  /** Fluid density, kg/m³. */
  rho: number;
}

export interface JetResult {
  input: JetInput;
  /** Jet area, m². */
  area: number;
  /** Mass striking the plate per second, kg/s. */
  mass: number;
  /** Speed of the jet relative to the plate, m/s. */
  relative: number;
  /** 1 − cos(angle). */
  factor: number;
  /** Force in the jet direction, N. */
  force: number;
  /** Work done per second, W. */
  power: number;
  /** Kinetic energy of the jet per second, W. */
  supplied: number;
  efficiency: number;
  /** Plate speed for the most efficiency and that efficiency (moving plates only). */
  bestU?: number;
  bestEfficiency?: number;
  answer: string;
  steps: string[];
}

/** Four significant figures, without trailing zeros, with a true minus sign. */
export const showJet = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  return String(Number(x.toPrecision(4))).replace('-', '−');
};
const newtons = (f: number) => (Math.abs(f) >= 10000 ? `${showJet(f / 1000)} kN` : `${showJet(f)} N`);
const watts = (p: number) => (Math.abs(p) >= 10000 ? `${showJet(p / 1000)} kW` : `${showJet(p)} W`);
const pct = (x: number) => `${showJet(x * 100)}%`;

/** Efficiency of a moving plate at speed ratio r = u/V. */
export function jetEfficiency(motion: JetMotion, ratio: number, factor: number): number {
  if (motion === 'still') return 0;
  return motion === 'single' ? 2 * ratio * (1 - ratio) ** 2 * factor : 2 * ratio * (1 - ratio) * factor;
}

const num = (text: string) => {
  const t = text.trim().replace(/−/g, '-').replace(/,/g, '');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

export function parseJet(shape: JetShape, motion: JetMotion, f: { d: string; v: string; u: string; angle: string }): { values?: JetInput; error?: string } {
  const d = num(f.d);
  if (!(d > 0)) return { error: 'Type the jet diameter in mm, a number above 0.' };
  if (d > JET_LIMITS.maxD) return { error: 'Use a jet diameter of 2000 mm or less.' };
  const v = num(f.v);
  if (!(v > 0)) return { error: 'Type the jet velocity in m/s, a number above 0.' };
  if (v > JET_LIMITS.maxV) return { error: 'Use a jet velocity of 500 m/s or less.' };
  let u = 0;
  if (motion !== 'still') {
    u = num(f.u);
    if (Number.isNaN(u) || u < 0) return { error: 'Type the plate velocity in m/s, 0 or more, in the direction of the jet.' };
    if (u >= v) return { error: 'The plate must move slower than the jet, or the water never catches it.' };
  }
  let angle = 90;
  if (shape === 'curved') {
    angle = num(f.angle);
    if (Number.isNaN(angle) || angle < JET_LIMITS.minAngle || angle > JET_LIMITS.maxAngle) return { error: 'Type the angle the vane turns the jet through, from 1° to 180° (180° sends it straight back).' };
  }
  return { values: { shape, motion, d, v, u, angle, rho: 1000 } };
}

export function solveJet(input: JetInput): JetResult {
  const { shape, motion, d, v, u, angle, rho } = input;
  const n = showJet;
  const area = (Math.PI / 4) * (d / 1000) ** 2;
  const relative = v - u;
  const cos = Math.abs(angle - 90) < 1e-9 ? 0 : Math.abs(angle - 180) < 1e-9 ? -1 : Math.cos((angle * Math.PI) / 180);
  const factor = 1 - cos;
  // A single plate moving away only receives the water that catches up with it.
  const mass = rho * area * (motion === 'single' ? relative : v);
  const force = mass * relative * factor;
  const power = force * u;
  const supplied = 0.5 * rho * area * v ** 3;
  const efficiency = power / supplied;
  const steps: string[] = [`Jet area a = π/4 × (${n(d)}/1000)² = ${n(area)} m²`];
  const shapeText = shape === 'flat' ? 'the flat plate turns the jet through 90°, so the water leaves with no velocity along the jet: factor 1' : `the vane turns the jet through ${n(angle)}°, so the factor is 1 − cos ${n(angle)}° = ${n(factor)}`;
  if (motion === 'still') {
    steps.push(`Mass per second ρaV = ${n(rho)} × ${n(area)} × ${n(v)} = ${n(mass)} kg/s`);
    steps.push(`Force F = ρaV² (1 − cos θ): ${shapeText}. F = ${n(mass)} × ${n(v)} × ${n(factor)} = ${newtons(force)}`);
    steps.push(`The ${shape === 'flat' ? 'plate' : 'vane'} does not move, so no work is done on it.`);
  } else {
    steps.push(`Velocity of the jet relative to the plate: V − u = ${n(v)} − ${n(u)} = ${n(relative)} m/s`);
    steps.push(
      motion === 'single'
        ? `Mass per second striking a single plate moving away: ρa(V − u) = ${n(rho)} × ${n(area)} × ${n(relative)} = ${n(mass)} kg/s`
        : `With a series of plates every drop of the jet strikes one of them: mass per second ρaV = ${n(rho)} × ${n(area)} × ${n(v)} = ${n(mass)} kg/s`,
    );
    steps.push(`Force F = mass per second × (V − u)(1 − cos θ): ${shapeText}. F = ${n(mass)} × ${n(relative)} × ${n(factor)} = ${newtons(force)}`);
    steps.push(`Work done per second = F × u = ${n(force)} × ${n(u)} = ${watts(power)}`);
    steps.push(`Kinetic energy of the jet per second = ½ρaV³ = ${watts(supplied)}, so efficiency η = work ÷ energy supplied = ${pct(efficiency)}`);
  }
  let bestU: number | undefined;
  let bestEfficiency: number | undefined;
  if (motion !== 'still') {
    const r = motion === 'single' ? 1 / 3 : 1 / 2;
    bestU = r * v;
    bestEfficiency = jetEfficiency(motion, r, factor);
    steps.push(
      motion === 'single'
        ? `Most efficient when u = V/3 = ${n(bestU)} m/s: η = (8/27)(1 − cos θ) = ${pct(bestEfficiency)}`
        : `Most efficient when u = V/2 = ${n(bestU)} m/s: η = (1 − cos θ)/2 = ${pct(bestEfficiency)}`,
    );
  }
  const answer = motion === 'still' ? `F = ${newtons(force)} on the ${shape === 'flat' ? 'plate' : 'vane'}` : `F = ${newtons(force)}, power ${watts(power)}, η = ${pct(efficiency)}`;
  return { input, area, mass, relative, factor, force, power, supplied, efficiency, bestU, bestEfficiency, answer, steps };
}
