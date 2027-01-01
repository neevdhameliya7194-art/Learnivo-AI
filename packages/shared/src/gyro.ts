/**
 * Gyroscopic couple on a ship, aeroplane or other body that carries a spinning rotor:
 *   I = m·k²;  ω = 2πN/60;  C = I·ω·ωp
 * where ωp is the rate at which the spin axis is turned (v/R in a curve, or the pitching rate).
 * The direction comes from vectors, not from a list of rules: with x forward, y left and z up, the
 * reactive couple on the body is H × ωp. Deterministic, no AI.
 */

export const GYRO_LIMITS = { maxMass: 1e6, maxK: 50, maxRpm: 1e5, maxRate: 20, maxSpan: 200 } as const;

export type GyroSpin = 'cw' | 'ccw';
export type GyroMove = 'left' | 'right' | 'up' | 'down' | 'roll';

export const GYRO_MOVES: { id: GyroMove; name: string }[] = [
  { id: 'left', name: 'Turns left' },
  { id: 'right', name: 'Turns right' },
  { id: 'up', name: 'Nose rises' },
  { id: 'down', name: 'Nose falls' },
  { id: 'roll', name: 'Rolls' },
];

export interface GyroInput {
  mass: number;
  k: number;
  rpm: number;
  /** Rate of turning of the spin axis, rad/s. */
  rate: number;
  /** Distance between the two rotor bearings, m. */
  span: number;
  /** Direction of spin seen from behind. */
  spin: GyroSpin;
  move: GyroMove;
}

export type GyroVec = [number, number, number];

export interface GyroResult {
  input: GyroInput;
  inertia: number;
  omega: number;
  momentum: number;
  couple: number;
  bearing: number;
  /** Unit vectors: x forward, y left, z up. */
  spinAxis: GyroVec;
  turnAxis: GyroVec;
  reaction: GyroVec;
  effect: 'nose up' | 'nose down' | 'nose left' | 'nose right' | 'none';
  answer: string;
}

export const GYRO_EXAMPLES = [
  { label: 'Ship turbine, left turn', mass: '8000', k: '0.6', rpm: '1800', rate: '0.1', span: '4', spin: 'cw', move: 'left' },
  { label: 'Aeroplane, right turn', mass: '400', k: '0.3', rpm: '2400', rate: '1.11', span: '1.2', spin: 'cw', move: 'right' },
  { label: 'Ship pitching', mass: '8000', k: '0.6', rpm: '1800', rate: '0.05', span: '4', spin: 'cw', move: 'up' },
  { label: 'Ship rolling', mass: '8000', k: '0.6', rpm: '1800', rate: '0.05', span: '4', spin: 'cw', move: 'roll' },
] as const;

export function fmtGyro(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** A couple with its unit, in N·m or kN·m. */
export function gyroCoupleText(v: number): string {
  return Math.abs(v) >= 1000 ? `${fmtGyro(v / 1000)} kN·m` : `${fmtGyro(v)} N·m`;
}

export function gyroForceText(v: number): string {
  return Math.abs(v) >= 1000 ? `${fmtGyro(v / 1000)} kN` : `${fmtGyro(v)} N`;
}

const TURN: Record<GyroMove, GyroVec> = { left: [0, 0, 1], right: [0, 0, -1], up: [0, -1, 0], down: [0, 1, 0], roll: [1, 0, 0] };

export function gyroCross(a: GyroVec, b: GyroVec): GyroVec {
  // "+ 0" turns −0 into 0.
  return [a[1] * b[2] - a[2] * b[1] + 0, a[2] * b[0] - a[0] * b[2] + 0, a[0] * b[1] - a[1] * b[0] + 0];
}

export function parseGyro(t: { mass: string; k: string; rpm: string; rate: string; span: string; spin: GyroSpin; move: GyroMove }): { values?: GyroInput; error?: string } {
  const L = GYRO_LIMITS;
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const ok = (v: number, max: number) => v > 0 && v <= max;
  const [mass, k, rpm, rate, span] = [num(t.mass), num(t.k), num(t.rpm), num(t.rate), num(t.span)];
  if (!ok(mass, L.maxMass)) return { error: 'The rotor mass is a number of kg above 0, up to 1000000.' };
  if (!ok(k, L.maxK)) return { error: `The radius of gyration is a number of metres above 0, up to ${L.maxK}.` };
  if (!ok(rpm, L.maxRpm)) return { error: 'The rotor speed is a number of rev/min above 0, up to 100000.' };
  if (!ok(rate, L.maxRate)) return { error: `The turning rate is a number of rad/s above 0, up to ${L.maxRate}. In a curve it is speed ÷ radius.` };
  if (!ok(span, L.maxSpan)) return { error: `The bearing distance is a number of metres above 0, up to ${L.maxSpan}.` };
  return { values: { mass, k, rpm, rate, span, spin: t.spin, move: t.move } };
}

export function solveGyro(input: GyroInput): GyroResult {
  const { mass, k, rpm, rate, span, spin, move } = input;
  const inertia = mass * k * k;
  const omega = (2 * Math.PI * rpm) / 60;
  const momentum = inertia * omega;
  // Clockwise seen from behind: by the right-hand rule the spin vector points forward.
  const spinAxis: GyroVec = [spin === 'cw' ? 1 : -1, 0, 0];
  const turnAxis = TURN[move];
  const reaction = gyroCross(spinAxis, turnAxis);
  const couple = move === 'roll' ? 0 : momentum * rate;
  const [, y, z] = reaction;
  // A couple about +y (left) turns the nose down; about +z (up) it turns the nose left.
  const effect = y > 0 ? 'nose down' : y < 0 ? 'nose up' : z > 0 ? 'nose left' : z < 0 ? 'nose right' : 'none';
  const push = { 'nose up': 'lifts the nose', 'nose down': 'pushes the nose down', 'nose left': 'swings the nose to the left', 'nose right': 'swings the nose to the right', none: '' }[effect];
  const answer =
    effect === 'none'
      ? 'There is no gyroscopic couple: rolling turns the body about the spin axis itself, so the axis keeps its direction.'
      : `The gyroscopic couple is ${gyroCoupleText(couple)}, and its reaction ${push}. Each bearing carries an extra ${gyroForceText(couple / span)}.`;
  return { input, inertia, omega, momentum, couple, bearing: couple / span, spinAxis, turnAxis, reaction, effect, answer };
}
