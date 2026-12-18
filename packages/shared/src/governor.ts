/**
 * Porter governor with equal arms of length l, all pivoted on the axis of rotation (q = tan β / tan α = 1).
 *   height h = √(l² − r²) for a ball at radius r; the sleeve sits 2h below the top pivot.
 *   equilibrium (no friction): ω² = g·(m + M) / (m·h), N = 60·ω / (2π) rpm
 *   with sleeve friction F: ω² = (m·g + M·g ± F) / (m·h), + when the sleeve is about to rise, − when about to fall
 *   Watt governor (no central load): ω² = g / h
 *   sleeve lift between the lowest (r1) and highest (r2) ball positions = 2·(h1 − h2)
 *   sensitiveness = (N2 − N1) / mean speed; coefficient of insensitiveness = (N_rise − N_fall) / N.
 * Lengths in mm, masses in kg, force in N, g = 9.81 m/s². Deterministic, no AI.
 */

export const GOVERNOR_G = 9.81;
export const GOVERNOR_LIMITS = { maxArm: 5000, maxBall: 1000, maxSleeve: 10000, maxFriction: 100000 } as const;

export interface GovernorInput {
  /** Arm length, mm (upper and lower arms equal). */
  l: number;
  /** Mass of each ball, kg. */
  m: number;
  /** Central load on the sleeve, kg. */
  M: number;
  /** Friction force at the sleeve, N. */
  F: number;
  /** Ball radius at the lowest position (governor begins to lift), mm. */
  r1: number;
  /** Ball radius at the highest position, mm. */
  r2: number;
}

export interface GovernorPosition {
  /** Ball radius, mm. */
  r: number;
  /** Governor height, mm. */
  h: number;
  /** Arm angle to the axis, degrees. */
  angle: number;
  /** Equilibrium speed with no friction, rpm. */
  N: number;
  /** Speed at which the sleeve is about to rise (friction opposing), rpm. */
  Nrise: number;
  /** Speed at which the sleeve is about to fall, rpm. */
  Nfall: number;
  /** Watt governor speed at the same height, rpm. */
  Nwatt: number;
}

export interface GovernorResult {
  input: GovernorInput;
  low: GovernorPosition;
  high: GovernorPosition;
  /** N2 − N1 with no friction, rpm. */
  range: number;
  /** Highest rising speed − lowest falling speed, rpm (the full band with friction). */
  rangeFriction: number;
  /** (N2 − N1) / mean speed. */
  sensitiveness: number;
  /** Sleeve lift, mm. */
  lift: number;
  /** (Nrise − Nfall) / N at the lowest position. */
  insensitiveness: number;
  answer: string;
}

export function fmtGovernor(v: number): string {
  if (v === 0) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

const rpm = (omega2: number) => (omega2 > 0 ? (60 * Math.sqrt(omega2)) / (2 * Math.PI) : 0);

/** Equilibrium speed in rpm at height h (mm), with sleeve force term s = ±F (N). */
export function governorSpeed(m: number, M: number, hMm: number, s = 0): number {
  const g = GOVERNOR_G;
  return rpm((m * g + M * g + s) / (m * (hMm / 1000)));
}

function position(input: GovernorInput, r: number): GovernorPosition {
  const { l, m, M, F } = input;
  const h = Math.sqrt(l * l - r * r);
  return {
    r,
    h,
    angle: (Math.asin(r / l) * 180) / Math.PI,
    N: governorSpeed(m, M, h),
    Nrise: governorSpeed(m, M, h, F),
    Nfall: governorSpeed(m, M, h, -F),
    Nwatt: governorSpeed(m, 0, h),
  };
}

export function parseGovernor(
  lText: string,
  mText: string,
  MText: string,
  FText: string,
  r1Text: string,
  r2Text: string,
): { values?: GovernorInput; error?: string } {
  const L = GOVERNOR_LIMITS;
  const num = (t: string): number | null => {
    const v = t.trim();
    return /^(\d+(\.\d*)?|\.\d+)$/.test(v) ? Number(v) : null;
  };
  const l = num(lText);
  if (l === null || l <= 0 || l > L.maxArm) return { error: `The arm length is a number of millimetres, more than 0 and at most ${L.maxArm}.` };
  const m = num(mText);
  if (m === null || m <= 0 || m > L.maxBall) return { error: `The mass of each ball is a number of kilograms, more than 0 and at most ${L.maxBall}.` };
  const M = num(MText);
  if (M === null || M > L.maxSleeve) return { error: `The central load on the sleeve is a number of kilograms, from 0 to ${L.maxSleeve}.` };
  const F = num(FText);
  if (F === null || F > L.maxFriction) return { error: `The sleeve friction is a number of newtons, from 0 to ${L.maxFriction}.` };
  if (F >= (m + M) * GOVERNOR_G) return { error: 'The sleeve friction must be less than the total weight of the balls and the load, (m + M)·g, or the sleeve could never fall.' };
  const r1 = num(r1Text);
  if (r1 === null || r1 <= 0 || r1 >= l) return { error: 'The lowest ball radius is a number of millimetres, more than 0 and less than the arm length.' };
  const r2 = num(r2Text);
  if (r2 === null || r2 <= 0 || r2 >= l) return { error: 'The highest ball radius is a number of millimetres, more than 0 and less than the arm length.' };
  if (r2 <= r1) return { error: 'The balls fly outwards as the speed rises, so the highest-position radius must be larger than the lowest-position radius.' };
  return { values: { l, m, M, F, r1, r2 } };
}

export function solveGovernor(input: GovernorInput): GovernorResult {
  const f = fmtGovernor;
  const low = position(input, input.r1);
  const high = position(input, input.r2);
  const range = high.N - low.N;
  const rangeFriction = high.Nrise - low.Nfall;
  const sensitiveness = (2 * range) / (high.N + low.N);
  const lift = 2 * (low.h - high.h);
  const insensitiveness = (low.Nrise - low.Nfall) / low.N;
  const friction =
    input.F > 0
      ? ` With ${f(input.F)} N of sleeve friction the sleeve starts to rise only at ${f(low.Nrise)} rpm and reaches the top at ${f(high.Nrise)} rpm; falling, it leaves the top at ${f(high.Nfall)} rpm and reaches the bottom at ${f(low.Nfall)} rpm, so the speed can wander over ${f(rangeFriction)} rpm (coefficient of insensitiveness ${f(insensitiveness)} at the bottom).`
      : '';
  const answer =
    `Lowest position: h = √(${f(input.l)}² − ${f(input.r1)}²) = ${f(low.h)} mm, N1 = ${f(low.N)} rpm. ` +
    `Highest position: h = ${f(high.h)} mm, N2 = ${f(high.N)} rpm. ` +
    `Range of speed ${f(range)} rpm (sensitiveness ${f(sensitiveness)}), sleeve lift ${f(lift)} mm.` +
    friction;
  return { input, low, high, range, rangeFriction, sensitiveness, lift, insensitiveness, answer };
}
