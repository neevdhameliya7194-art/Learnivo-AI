/**
 * Cams and followers: the displacement, velocity and acceleration of a radial follower driven by a
 * disc cam turning at a steady speed, for the four textbook laws of motion (uniform velocity,
 * simple harmonic, uniform acceleration and retardation, cycloidal), with a rise, an outer dwell, a
 * return and an inner dwell. The cam profile for a knife-edge follower is r = rb + s(θ).
 * Deterministic, no AI.
 */

export type CamLaw = 'uniform' | 'shm' | 'uaccel' | 'cycloidal';

export const CAM_LAW_NAMES: Record<CamLaw, string> = {
  uniform: 'uniform velocity',
  shm: 'simple harmonic',
  uaccel: 'uniform acceleration and retardation',
  cycloidal: 'cycloidal',
};

export interface CamInput {
  /** Lift (stroke) of the follower, mm. */
  h: number;
  /** Base circle radius, mm. */
  rb: number;
  /** Angles of the cam, degrees. */
  rise: number;
  dwell: number;
  ret: number;
  riseLaw: CamLaw;
  returnLaw: CamLaw;
  /** Cam speed, rpm. */
  rpm: number;
  /** Cam angle to look at, degrees 0–360. */
  theta: number;
}

export type CamPhase = 'rise' | 'outer dwell' | 'return' | 'inner dwell';

export interface CamPoint {
  theta: number;
  phase: CamPhase;
  /** Displacement mm, velocity m/s, acceleration m/s². */
  s: number;
  v: number;
  a: number;
}

export interface CamPeak {
  /** Largest speed (m/s) and largest acceleration (m/s²; Infinity for uniform velocity). */
  vMax: number;
  aMax: number;
  vFormula: string;
  aFormula: string;
}

export interface CamResult {
  input: CamInput;
  /** rad/s */
  omega: number;
  innerDwell: number;
  risePeak: CamPeak;
  returnPeak: CamPeak;
  at: CamPoint;
  /** Displacement every 2° from 0° to 360° (181 points), for the diagram and the profile. */
  curve: CamPoint[];
  lines: string[];
  answer: string;
}

export const CAM_LIMITS = { maxLift: 500, maxRadius: 1000, maxRpm: 10000 } as const;

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showCam = s4;

const RAD = Math.PI / 180;

function num(t: string): number {
  const x = t.trim().replace(/−/g, '-');
  return x === '' ? NaN : Number(x);
}

export function parseCam(h: string, rb: string, rise: string, dwell: string, ret: string, riseLaw: CamLaw, returnLaw: CamLaw, rpm: string, theta: string): { values?: CamInput; error?: string } {
  const H = num(h);
  if (!Number.isFinite(H) || H <= 0 || H > CAM_LIMITS.maxLift) return { error: `Type the lift h in mm (above 0, up to ${CAM_LIMITS.maxLift}).` };
  const R = num(rb);
  if (!Number.isFinite(R) || R <= 0 || R > CAM_LIMITS.maxRadius) return { error: `Type the base circle radius in mm (above 0, up to ${CAM_LIMITS.maxRadius}).` };
  const up = num(rise);
  if (!Number.isFinite(up) || up <= 0) return { error: 'The rise angle must be a number of degrees above 0.' };
  const dw = num(dwell);
  if (!Number.isFinite(dw) || dw < 0) return { error: 'The outer dwell must be 0° or more.' };
  const down = num(ret);
  if (!Number.isFinite(down) || down <= 0) return { error: 'The return angle must be a number of degrees above 0.' };
  const total = up + dw + down;
  if (total > 360 + 1e-9) return { error: `Rise + dwell + return is ${s4(total)}°, more than one turn (360°).` };
  const n = num(rpm);
  if (!Number.isFinite(n) || n <= 0 || n > CAM_LIMITS.maxRpm) return { error: `Type the cam speed in rpm (above 0, up to ${CAM_LIMITS.maxRpm}).` };
  const th = num(theta);
  if (!Number.isFinite(th) || th < 0 || th > 360) return { error: 'The cam angle θ must be from 0° to 360°.' };
  return { values: { h: H, rb: R, rise: up, dwell: dw, ret: down, riseLaw, returnLaw, rpm: n, theta: th } };
}

/**
 * One law over its own angle β (radians), at fraction u of it (0–1): displacement (mm),
 * ds/dθ (mm/rad) and d²s/dθ² (mm/rad²).
 */
export function camLaw(law: CamLaw, h: number, beta: number, u: number): { s: number; ds: number; dds: number } {
  const x = Math.min(1, Math.max(0, u));
  switch (law) {
    case 'uniform':
      return { s: h * x, ds: h / beta, dds: 0 };
    case 'shm':
      return { s: (h / 2) * (1 - Math.cos(Math.PI * x)), ds: ((Math.PI * h) / (2 * beta)) * Math.sin(Math.PI * x), dds: ((Math.PI * Math.PI * h) / (2 * beta * beta)) * Math.cos(Math.PI * x) };
    case 'uaccel':
      return x <= 0.5
        ? { s: 2 * h * x * x, ds: (4 * h * x) / beta, dds: (4 * h) / (beta * beta) }
        : { s: h - 2 * h * (1 - x) * (1 - x), ds: (4 * h * (1 - x)) / beta, dds: (-4 * h) / (beta * beta) };
    case 'cycloidal':
      return { s: h * (x - Math.sin(2 * Math.PI * x) / (2 * Math.PI)), ds: (h / beta) * (1 - Math.cos(2 * Math.PI * x)), dds: ((2 * Math.PI * h) / (beta * beta)) * Math.sin(2 * Math.PI * x) };
  }
}

function peak(law: CamLaw, h: number, betaDeg: number, omega: number): CamPeak {
  const b = betaDeg * RAD;
  const w = omega;
  switch (law) {
    case 'uniform':
      return { vMax: (h * w) / b / 1000, aMax: Infinity, vFormula: 'hω ÷ β', aFormula: 'in theory infinite at the start and end (the speed jumps)' };
    case 'shm':
      return { vMax: (Math.PI * h * w) / (2 * b) / 1000, aMax: (Math.PI * Math.PI * h * w * w) / (2 * b * b) / 1000, vFormula: 'πhω ÷ 2β', aFormula: 'π²hω² ÷ 2β²' };
    case 'uaccel':
      return { vMax: (2 * h * w) / b / 1000, aMax: (4 * h * w * w) / (b * b) / 1000, vFormula: '2hω ÷ β', aFormula: '4hω² ÷ β²' };
    case 'cycloidal':
      return { vMax: (2 * h * w) / b / 1000, aMax: (2 * Math.PI * h * w * w) / (b * b) / 1000, vFormula: '2hω ÷ β', aFormula: '2πhω² ÷ β²' };
  }
}

/** The follower at cam angle θ (degrees; 360 is the same as 0). */
export function camPoint(input: Omit<CamInput, 'theta' | 'rpm'>, omega: number, thetaDeg: number): CamPoint {
  const { h, rise, dwell, ret, riseLaw, returnLaw } = input;
  const t = thetaDeg >= 360 ? 0 : thetaDeg;
  if (t < rise) {
    const k = camLaw(riseLaw, h, rise * RAD, t / rise);
    return { theta: thetaDeg, phase: 'rise', s: k.s, v: (k.ds * omega) / 1000, a: (k.dds * omega * omega) / 1000 };
  }
  if (t < rise + dwell) return { theta: thetaDeg, phase: 'outer dwell', s: h, v: 0, a: 0 };
  if (t < rise + dwell + ret) {
    const k = camLaw(returnLaw, h, ret * RAD, (t - rise - dwell) / ret);
    return { theta: thetaDeg, phase: 'return', s: h - k.s, v: -(k.ds * omega) / 1000, a: -(k.dds * omega * omega) / 1000 };
  }
  return { theta: thetaDeg, phase: 'inner dwell', s: 0, v: 0, a: 0 };
}

export function solveCam(input: CamInput): CamResult {
  const { h, rb, rise, dwell, ret, riseLaw, returnLaw, rpm, theta } = input;
  const omega = (2 * Math.PI * rpm) / 60;
  const innerDwell = Math.max(0, 360 - rise - dwell - ret);
  const risePeak = peak(riseLaw, h, rise, omega);
  const returnPeak = peak(returnLaw, h, ret, omega);
  const at = camPoint(input, omega, theta);
  const curve = Array.from({ length: 181 }, (_, i) => camPoint(input, omega, i * 2));
  const aText = (p: CamPeak) => (Number.isFinite(p.aMax) ? `${p.aFormula} = ${s4(p.aMax)} m/s²` : p.aFormula);
  const lines = [
    `ω = 2πN ÷ 60 = 2π × ${s4(rpm)} ÷ 60 = ${s4(omega)} rad/s`,
    `Rise of ${s4(h)} mm over ${s4(rise)}° (${CAM_LAW_NAMES[riseLaw]}), outer dwell ${s4(dwell)}°, return over ${s4(ret)}° (${CAM_LAW_NAMES[returnLaw]}), inner dwell ${s4(innerDwell)}°`,
    `Rise (β = ${s4(rise)}° = ${s4(rise * RAD)} rad): largest speed = ${risePeak.vFormula} = ${s4(risePeak.vMax)} m/s; largest acceleration ${aText(risePeak)}`,
    `Return (β = ${s4(ret)}° = ${s4(ret * RAD)} rad): largest speed = ${returnPeak.vFormula} = ${s4(returnPeak.vMax)} m/s; largest acceleration ${aText(returnPeak)}`,
    `At θ = ${s4(theta)}° the follower is in the ${at.phase}: s = ${s4(at.s)} mm, v = ${s4(at.v)} m/s, a = ${s4(at.a)} m/s²`,
    `Knife-edge follower: cam radius at θ = rb + s = ${s4(rb)} + ${s4(at.s)} = ${s4(rb + at.s)} mm`,
  ];
  const answer = `At θ = ${s4(theta)}° (${at.phase}) the follower is lifted ${s4(at.s)} mm of ${s4(h)} mm, moving at ${s4(at.v)} m/s.`;
  return { input, omega, innerDwell, risePeak, returnPeak, at, curve, lines, answer };
}
