/**
 * Flywheel sizing from a turning moment diagram.
 * The areas between the turning moment curve and the mean resisting torque line, taken in order
 * round one cycle, are the energy gained (+) or lost (−) by the flywheel. Starting from energy E at
 * point A, the energy at each later point is E plus the running sum. Over a cycle the areas cancel.
 *   maximum fluctuation of energy ΔE = (greatest energy) − (least energy)
 *   ΔE = I·ω²·Cs, so I = ΔE / (ω²·Cs), with ω = 2πN/60 and Cs = (N1 − N2)/N
 *   a rim flywheel of mean radius R: I ≈ m·R², so m = I / R²
 *   speeds: N1 = N(1 + Cs/2) at the greatest energy, N2 = N(1 − Cs/2) at the least.
 * Energies in J, speed in rpm, Cs entered as a percentage. Deterministic, no AI.
 */

export const FLYWHEEL_LIMITS = { maxSpeed: 100000, minAreas: 2, maxAreas: 12, maxArea: 1e9, maxCs: 20, maxRadius: 10 } as const;

export interface FlywheelInput {
  /** Mean speed, rpm. */
  N: number;
  /** Signed areas in order round the cycle, J (+ above the mean torque line, − below). */
  areas: number[];
  /** Total fluctuation of speed (N1 − N2)/N, as a percentage. */
  csPercent: number;
  /** Mean radius of the rim, m. */
  R: number;
}

export interface FlywheelPoint {
  /** A, B, C… */
  name: string;
  /** Energy above the energy at A, J. */
  energy: number;
}

export interface FlywheelResult {
  input: FlywheelInput;
  points: FlywheelPoint[];
  maxNames: string[];
  minNames: string[];
  maxEnergy: number;
  minEnergy: number;
  /** Maximum fluctuation of energy, J. */
  dE: number;
  /** Mean angular speed, rad/s. */
  omega: number;
  cs: number;
  /** Moment of inertia, kg·m². */
  I: number;
  /** Rim mass, kg. */
  mass: number;
  /** Greatest and least speeds, rpm. */
  N1: number;
  N2: number;
  /** Kinetic energy at the mean speed, J. */
  ke: number;
  answer: string;
}

export function fmtFlywheel(v: number): string {
  if (v === 0 || Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** A signed energy with its sign shown, such as +600 or −1000. */
export function flywheelSigned(v: number): string {
  return v > 0 ? `+${fmtFlywheel(v)}` : fmtFlywheel(v);
}

export const flywheelPointName = (i: number): string => String.fromCharCode(65 + i);

export function parseFlywheel(NText: string, areasText: string, csText: string, RText: string): { values?: FlywheelInput; error?: string } {
  const L = FLYWHEEL_LIMITS;
  const num = (t: string): number | null => {
    const v = t.trim();
    return /^(\d+(\.\d*)?|\.\d+)$/.test(v) ? Number(v) : null;
  };
  const N = num(NText);
  if (N === null || N <= 0 || N > L.maxSpeed) return { error: `The mean speed is a number of rpm, more than 0 and at most ${L.maxSpeed}.` };
  const tokens = areasText
    .replace(/[−–]/g, '-')
    .split(/[\s,;]+/)
    .filter(Boolean);
  if (!tokens.length) return { error: 'Type the areas between the turning moment curve and the mean torque line in joules, in order round the cycle, such as +600 −1000 +800 −400.' };
  const areas: number[] = [];
  for (const t of tokens) {
    if (!/^[+-]?(\d+(\.\d*)?|\.\d+)$/.test(t)) return { error: `"${t.replace('-', '−')}" is not a number of joules. Write gains with + and losses with −.` };
    const a = Number(t);
    if (a === 0) return { error: 'An area cannot be 0: leave it out.' };
    if (Math.abs(a) > L.maxArea) return { error: `Each area is at most ${L.maxArea} J.` };
    areas.push(a);
  }
  if (areas.length < L.minAreas || areas.length > L.maxAreas) return { error: `Use ${L.minAreas} to ${L.maxAreas} areas.` };
  const sum = areas.reduce((s, a) => s + a, 0);
  const scale = areas.reduce((s, a) => s + Math.abs(a), 0);
  if (Math.abs(sum) > 1e-9 * scale) return { error: `Over one cycle the energy gained must equal the energy lost, but these areas add up to ${flywheelSigned(sum)} J. Change one so they add up to 0.` };
  const csPercent = num(csText);
  if (csPercent === null || csPercent <= 0 || csPercent > L.maxCs) return { error: `The total fluctuation of speed is a percentage of the mean speed, more than 0 and at most ${L.maxCs}.` };
  const R = num(RText);
  if (R === null || R <= 0 || R > L.maxRadius) return { error: `The mean radius of the rim is a number of metres, more than 0 and at most ${L.maxRadius}.` };
  return { values: { N, areas, csPercent, R } };
}

export function solveFlywheel(input: FlywheelInput): FlywheelResult {
  const f = fmtFlywheel;
  const { N, areas, csPercent, R } = input;
  const points: FlywheelPoint[] = [];
  let e = 0;
  for (let i = 0; i < areas.length; i++) {
    points.push({ name: flywheelPointName(i), energy: e });
    e += areas[i]!;
  }
  const energies = points.map((p) => p.energy);
  const maxEnergy = Math.max(...energies);
  const minEnergy = Math.min(...energies);
  const near = (a: number, b: number) => Math.abs(a - b) <= 1e-9 * Math.max(1, Math.abs(maxEnergy - minEnergy));
  const maxNames = points.filter((p) => near(p.energy, maxEnergy)).map((p) => p.name);
  const minNames = points.filter((p) => near(p.energy, minEnergy)).map((p) => p.name);
  const dE = maxEnergy - minEnergy;
  const omega = (2 * Math.PI * N) / 60;
  const cs = csPercent / 100;
  const I = dE / (omega * omega * cs);
  const mass = I / (R * R);
  const N1 = N * (1 + cs / 2);
  const N2 = N * (1 - cs / 2);
  const ke = 0.5 * I * omega * omega;
  const answer =
    `The energy is greatest at ${maxNames.join(' and ')} (${flywheelSigned(maxEnergy)} J relative to A) and least at ${minNames.join(' and ')} (${flywheelSigned(minEnergy)} J relative to A), so ΔE = ${f(dE)} J. ` +
    `With ω = ${f(omega)} rad/s and Cs = ${f(cs)}, I = ΔE/(ω²·Cs) = ${f(I)} kg·m², and a rim of radius ${f(R)} m needs a mass of ${f(mass)} kg. ` +
    `The speed swings between ${f(N2)} and ${f(N1)} rpm.`;
  return { input, points, maxNames, minNames, maxEnergy, minEnergy, dE, omega, cs, I, mass, N1, N2, ke, answer };
}
