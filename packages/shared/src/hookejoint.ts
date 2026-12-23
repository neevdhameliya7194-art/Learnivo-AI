/**
 * Hooke's (universal) joint: two shafts meet at an angle, and the driven shaft speeds up and slows
 * down twice in every turn although the driving shaft turns evenly. Speeds, the angle it runs ahead
 * or behind, acceleration, and the second joint that cures it. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export interface HookeInput {
  /** Speed of the driving shaft, rev/min. */
  rpm: number;
  /** Angle between the shafts, degrees. */
  alpha: number;
  /** Angle turned by the driving shaft, degrees, from the plane of the two shafts. */
  theta: number;
  /** Moment of inertia turned by the driven shaft, kg·m². */
  inertia: number;
}

export interface HookePoint {
  /** Angle of the driven shaft, degrees, counted on with the driving shaft. */
  driven: number;
  /** Driven speed divided by driving speed. */
  ratio: number;
  /** Angular acceleration of the driven shaft, rad/s². */
  accel: number;
}

export interface HookeResult extends HookePoint {
  input: HookeInput;
  omega: number;
  maxRatio: number;
  minRatio: number;
  /** Largest minus smallest speed, divided by the driving speed. */
  swing: number;
  /** Driving angles at which both shafts turn equally fast, and where the acceleration is largest, degrees. */
  equalAt: number;
  peakAt: number;
  peakAccel: number;
  /** Largest angle between the two shafts' positions, degrees. */
  lag: number;
  lines: string[];
  answer: string;
}

const s4 = showPlate;
const rad = Math.PI / 180;

export function hookePoint(rpm: number, alpha: number, theta: number): HookePoint {
  const w = (rpm * 2 * Math.PI) / 60;
  const [ca, sa] = [Math.cos(alpha * rad), Math.sin(alpha * rad)];
  const [ct, st] = [Math.cos(theta * rad), Math.sin(theta * rad)];
  const under = 1 - ct * ct * sa * sa;
  // tan(driven) = tan(theta) / cos(alpha), kept in the same turn as theta.
  const raw = Math.atan2(st, ct * ca) / rad;
  const driven = raw + 360 * Math.round((theta - raw) / 360);
  return { driven, ratio: ca / under, accel: (-w * w * ca * sa * sa * Math.sin(2 * theta * rad)) / (under * under) };
}

export function parseHooke(f: { rpm: string; alpha: string; theta: string; inertia: string }): { values?: HookeInput; error?: string } {
  const [rpm, alpha, theta, inertia] = [f.rpm, f.alpha, f.theta, f.inertia].map((t) => Number(t.trim() || NaN)) as [number, number, number, number];
  if (!(rpm >= 1 && rpm <= 20000)) return { error: 'The speed must be 1 to 20000 rev/min.' };
  if (!(alpha >= 0 && alpha <= 45)) return { error: 'The angle between the shafts must be 0 to 45°.' };
  if (!(theta >= 0 && theta <= 360)) return { error: 'The angle turned must be 0 to 360°.' };
  if (!(inertia >= 0 && inertia <= 1000)) return { error: 'The moment of inertia must be 0 to 1000 kg·m².' };
  return { values: { rpm, alpha, theta, inertia } };
}

export function solveHooke(input: HookeInput): HookeResult {
  const { rpm, alpha, theta, inertia } = input;
  const omega = (rpm * 2 * Math.PI) / 60;
  const ca = Math.cos(alpha * rad);
  const sin2 = 1 - ca * ca;
  const here = hookePoint(rpm, alpha, theta);
  const maxRatio = 1 / ca;
  const minRatio = ca;
  const swing = maxRatio - minRatio;
  const equalAt = Math.atan(Math.sqrt(ca)) / rad;
  // Setting the derivative of the acceleration to zero gives a quadratic in cos 2θ.
  const q = (2 - sin2) / sin2;
  const peakAt = sin2 < 1e-9 ? 45 : (Math.acos((-q + Math.sqrt(q * q + 8)) / 2) / rad) / 2;
  const peakAccel = Math.abs(hookePoint(rpm, alpha, peakAt).accel);
  const lag = Math.atan((1 - ca) / (2 * Math.sqrt(ca))) / rad;
  const ahead = here.driven - theta;
  const small = Math.abs(ahead) < 1e-9;
  return {
    input,
    ...here,
    omega,
    maxRatio,
    minRatio,
    swing,
    equalAt,
    peakAt,
    peakAccel,
    lag,
    lines: [
      `Driving shaft: ω₁ = 2π × ${s4(rpm)} ÷ 60 = ${s4(omega)} rad/s, always the same.`,
      `At θ = ${s4(theta)}°: ω₂ ÷ ω₁ = cos α ÷ (1 − cos²θ sin²α) = ${s4(here.ratio)}, so the driven shaft turns at ${s4(here.ratio * rpm)} rev/min.`,
      `It has turned ${s4(here.driven)}°, from tan φ = tan θ ÷ cos α. ${small ? 'Both shafts are level.' : `That is ${s4(Math.abs(ahead))}° ${ahead > 0 ? 'ahead' : 'behind'}; it never gets further apart than ${s4(lag)}°.`}`,
      `Fastest: ω₁ ÷ cos α = ${s4(maxRatio * rpm)} rev/min at θ = 0° and 180°. Slowest: ω₁ × cos α = ${s4(minRatio * rpm)} rev/min at 90° and 270°.`,
      `Swing: (fastest − slowest) ÷ ω₁ = tan α × sin α = ${s4(swing * 100)}%.`,
      `Equal speeds when tan θ = ±√(cos α): at ${s4(equalAt)}°, ${s4(180 - equalAt)}°, ${s4(180 + equalAt)}° and ${s4(360 - equalAt)}°.`,
      alpha === 0
        ? 'The shafts are in line, so nothing speeds up or slows down.'
        : `Largest acceleration: ${s4(peakAccel)} rad/s², at θ = ${s4(peakAt)}° and three more places.${inertia > 0 ? ` With ${s4(inertia)} kg·m² this takes a torque of ${s4(inertia * peakAccel)} N·m, back and forth twice in every turn.` : ''}`,
    ],
    answer: alpha === 0 ? `The shafts are in line, so both turn at ${s4(rpm)} rev/min all the time.` : `The driven shaft swings between ${s4(minRatio * rpm)} and ${s4(maxRatio * rpm)} rev/min, twice in every turn.`,
  };
}
