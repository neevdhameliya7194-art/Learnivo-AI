/**
 * The slider-crank mechanism of an engine, with the cylinder in line with the crank: piston
 * displacement, velocity and acceleration (exact, beside the usual approximate formulas), and the
 * forces from gas pressure and piston inertia down to the crank torque. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export interface SliderInput {
  /** Crank radius and connecting-rod length, m. */
  r: number;
  L: number;
  /** Crank speed, rev/min. */
  rpm: number;
  /** Crank angle from top dead centre, degrees, 0 to below 360. */
  deg: number;
  /** Mass of the reciprocating parts, kg. */
  m: number;
  /** Gas force on the piston towards the crank, N. */
  gas: number;
}

/** Everything about the piston at one crank angle. Positive means towards the crank. */
export interface SliderState {
  /** Distance from top dead centre, m. */
  x: number;
  v: number;
  a: number;
  /** The approximate formulas of most textbooks. */
  vApprox: number;
  aApprox: number;
  /** Angle of the connecting rod with the line of stroke, degrees. */
  phi: number;
}

export interface SliderResult extends SliderState {
  input: SliderInput;
  n: number;
  omega: number;
  /** Highest piston speed and the first crank angle at which it happens. */
  top: { deg: number; v: number };
  inertia: number;
  effort: number;
  rod: number;
  side: number;
  torque: number;
  lines: string[];
  answer: string;
}

const s4 = showPlate;
const RAD = Math.PI / 180;

export function sliderAt(input: SliderInput, deg: number): SliderState {
  const { r, L, rpm } = input;
  const w = (2 * Math.PI * rpm) / 60;
  const n = L / r;
  const [s, c] = [Math.sin(deg * RAD), Math.cos(deg * RAD)];
  const root = Math.sqrt(L * L - r * r * s * s);
  const clean = (v: number, scale: number) => (Math.abs(v) < 1e-12 * scale ? 0 : v);
  return {
    x: clean(r * (1 - c) + L - root, r),
    v: clean(w * r * (s + (r * s * c) / root), w * r),
    a: clean(w * w * r * (c + (r * (c * c - s * s)) / root + (r ** 3 * s * s * c * c) / root ** 3), w * w * r),
    vApprox: clean(w * r * (s + (2 * s * c) / (2 * n)), w * r),
    aApprox: clean(w * w * r * (c + (c * c - s * s) / n), w * w * r),
    phi: clean(Math.asin((r * s) / L) / RAD, 1),
  };
}

export function parseSlider(f: { r: string; L: string; rpm: string; deg: string; m: string; gas: string }): { values?: SliderInput; error?: string } {
  const num = (t: string) => Number(t.trim().replace('−', '-') || NaN);
  const [r, L, rpm, deg, m, gas] = [num(f.r), num(f.L), num(f.rpm), num(f.deg), num(f.m), num(f.gas)];
  if (!(r >= 1 && r <= 2000)) return { error: 'The crank radius must be 1 to 2000 mm.' };
  if (!(L >= 1.5 * r && L <= 10 * r)) return { error: `The connecting rod must be 1.5 to 10 times the crank radius: ${s4(1.5 * r)} to ${s4(10 * r)} mm.` };
  if (!(rpm >= 1 && rpm <= 20000)) return { error: 'The crank speed must be 1 to 20000 rev/min.' };
  if (!(deg >= 0 && deg <= 360)) return { error: 'The crank angle must be 0 to 360 degrees.' };
  if (!(m >= 0 && m <= 5000)) return { error: 'The mass of the piston parts must be 0 to 5000 kg.' };
  if (!(Math.abs(gas) <= 1e7)) return { error: 'The gas force must be from −10000000 to 10000000 N.' };
  return { values: { r: r / 1000, L: L / 1000, rpm, deg: deg % 360, m, gas } };
}

export function solveSlider(input: SliderInput): SliderResult {
  const { r, L, rpm, deg, m, gas } = input;
  const st = sliderAt(input, deg);
  const n = L / r;
  const omega = (2 * Math.PI * rpm) / 60;
  // The speed rises to a single peak between the dead centres, where the acceleration is zero.
  let [lo, hi] = [0, 180];
  for (let i = 0; i < 60; i++) {
    const mid = (lo + hi) / 2;
    if (sliderAt(input, mid).a > 0) lo = mid;
    else hi = mid;
  }
  const top = { deg: lo, v: sliderAt(input, lo).v };
  const inertia = -m * st.a || 0;
  const effort = gas + inertia;
  const tan = Math.tan(st.phi * RAD);
  const rod = effort / Math.cos(st.phi * RAD);
  const side = effort * tan || 0;
  // Power balance: effort × piston speed = torque × crank speed.
  const torque = (effort * st.v) / omega || 0;
  const forces = m > 0 || gas !== 0;
  const minus = (x: number) => (x < 0 ? `− ${s4(-x)}` : `+ ${s4(x)}`);
  const lines = [
    `n = L/r = ${s4(n)} and ω = 2πN/60 = ${s4(omega)} rad/s.`,
    `sin φ = sin θ / n, so the connecting rod leans φ = ${s4(st.phi)}° from the line of stroke.`,
    `x = r(1 − cos θ) + L − √(L² − r² sin² θ) = ${s4(st.x * 1000)} mm of the ${s4(2 * r * 1000)} mm stroke.`,
    `v = ωr·sin(θ + φ)/cos φ = ${s4(st.v)} m/s. The usual ωr(sin θ + sin 2θ/2n) gives ${s4(st.vApprox)} m/s.`,
    `a = ${s4(st.a)} m/s². The usual ω²r(cos θ + cos 2θ/n) gives ${s4(st.aApprox)} m/s².`,
    `The piston is fastest at θ = ${s4(top.deg)}°, before the crank reaches 90°: ${s4(top.v)} m/s. There its acceleration is 0.`,
    ...(forces
      ? [
          `Piston effort = gas force − m·a = ${s4(gas)} ${minus(inertia)} = ${s4(effort)} N.`,
          `Force along the rod = effort/cos φ = ${s4(rod)} N, and the side push on the cylinder = effort × tan φ = ${s4(side)} N.`,
          `Crank torque = effort × r·sin(θ + φ)/cos φ = ${s4(torque)} N·m.${torque < 0 ? ' It is negative: the crank is driving the piston.' : ''}`,
        ]
      : []),
  ];
  const way = st.v > 0 ? `moving towards the crank at ${s4(st.v)} m/s` : st.v < 0 ? `moving away from the crank at ${s4(-st.v)} m/s` : 'at rest for an instant';
  return {
    ...st,
    input,
    n,
    omega,
    top,
    inertia,
    effort,
    rod,
    side,
    torque,
    lines,
    answer: `At ${s4(deg)}° the piston is ${s4(st.x * 1000)} mm from top dead centre, ${way}. Acceleration ${s4(st.a)} m/s²${forces ? `, crank torque ${s4(torque)} N·m` : ''}.`,
  };
}
