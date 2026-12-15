/**
 * DC machine: the EMF equation and the armature voltage balance of a DC motor or generator.
 *   E = P·φ·Z·N / (60·A), with A = P parallel paths for a lap winding and A = 2 for a wave winding;
 *   motor: V = Eb + Ia·Ra, so N = 60·A·Eb / (P·φ·Z);  generator: V = E − Ia·Ra;
 *   electromagnetic torque T = P·φ·Z·Ia / (2π·A) = E·Ia / ω.
 * Brush drop, armature reaction and the field current are neglected. Deterministic, no AI.
 */

export const DCMACHINE_LIMITS = { maxPoles: 48, maxZ: 100000, maxFlux: 10, maxRpm: 10000, maxV: 10000, maxR: 100, maxI: 10000 } as const;

export type DcMachineMode = 'motor' | 'generator';
export type DcWinding = 'lap' | 'wave';

export interface DcMachineInput {
  mode: DcMachineMode;
  winding: DcWinding;
  poles: number;
  /** Armature conductors. */
  z: number;
  /** Flux per pole, Wb. */
  flux: number;
  /** Armature resistance, Ω. */
  ra: number;
  /** Armature current, A. */
  ia: number;
  /** Speed in rpm (generator input). */
  rpm: number;
  /** Supply voltage (motor input). */
  volts: number;
}

export interface DcMachineResult {
  input: DcMachineInput;
  /** Parallel paths. */
  paths: number;
  /** Generated or back EMF, V. */
  emf: number;
  /** Terminal voltage, V. */
  terminal: number;
  /** Speed, rpm. */
  speed: number;
  /** Armature drop Ia·Ra, V. */
  drop: number;
  /** Electromagnetic torque, N·m. */
  torque: number;
  /** Power converted E·Ia, W. */
  developed: number;
  /** Armature copper loss Ia²·Ra, W. */
  copperLoss: number;
  /** Electrical power at the terminals V·Ia, W (input of a motor, output of a generator). */
  terminalPower: number;
  /** Armature efficiency: Eb/V for a motor, V/E for a generator. */
  efficiency: number;
  answer: string;
}

const sig = (v: number) => (Math.abs(v) < 5e-10 ? '0' : String(Number(v.toPrecision(4))).replace('-', '−'));

function num(text: string): number | undefined {
  const t = text.trim().replace(/[−–]/g, '-');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return undefined;
  return Number(t);
}

export function parseDcMachine(
  mode: DcMachineMode,
  winding: DcWinding,
  poles: string,
  z: string,
  flux: string,
  ra: string,
  ia: string,
  rpm: string,
  volts: string,
): { values?: DcMachineInput; error?: string } {
  const L = DCMACHINE_LIMITS;
  const P = num(poles);
  if (P === undefined || !Number.isInteger(P) || P < 2 || P > L.maxPoles || P % 2) return { error: `The number of poles is an even whole number from 2 to ${L.maxPoles}.` };
  const Z = num(z);
  if (Z === undefined || !Number.isInteger(Z) || Z < 2 || Z > L.maxZ || Z % 2) return { error: `The number of armature conductors Z is an even whole number from 2 to ${L.maxZ}.` };
  const f = num(flux);
  if (f === undefined || f <= 0 || f > L.maxFlux) return { error: `The flux per pole is more than 0 and at most ${L.maxFlux} Wb.` };
  const r = num(ra);
  if (r === undefined || r < 0 || r > L.maxR) return { error: `The armature resistance Ra is from 0 to ${L.maxR} Ω.` };
  const i = num(ia);
  if (i === undefined || i <= 0 || i > L.maxI) return { error: `The armature current Ia is more than 0 and at most ${L.maxI} A.` };
  const A = winding === 'lap' ? P : 2;
  if (mode === 'generator') {
    const n = num(rpm);
    if (n === undefined || n <= 0 || n > L.maxRpm) return { error: `The speed is more than 0 and at most ${L.maxRpm} rpm.` };
    const e = (P * f * Z * n) / (60 * A);
    if (i * r >= e) return { error: `The armature drop Ia·Ra = ${sig(i * r)} V is not less than the generated EMF E = ${sig(e)} V, so there would be no terminal voltage. Lower Ia or Ra.` };
    return { values: { mode, winding, poles: P, z: Z, flux: f, ra: r, ia: i, rpm: n, volts: 0 } };
  }
  const v = num(volts);
  if (v === undefined || v <= 0 || v > L.maxV) return { error: `The supply voltage is more than 0 and at most ${L.maxV} V.` };
  if (i * r >= v) return { error: `The armature drop Ia·Ra = ${sig(i * r)} V is not less than the supply ${sig(v)} V, so there is no back EMF and the motor would not turn. Lower Ia or Ra.` };
  const n = (60 * A * (v - i * r)) / (P * f * Z);
  if (n > L.maxRpm) return { error: `That gives a speed of ${sig(n)} rpm, above ${L.maxRpm} rpm. Raise the flux or the number of conductors.` };
  return { values: { mode, winding, poles: P, z: Z, flux: f, ra: r, ia: i, rpm: 0, volts: v } };
}

export function solveDcMachine(input: DcMachineInput): DcMachineResult {
  const { mode, winding, poles, z, flux, ra, ia } = input;
  const paths = winding === 'lap' ? poles : 2;
  const k = (poles * flux * z) / (60 * paths);
  const drop = ia * ra;
  let emf: number;
  let terminal: number;
  let speed: number;
  if (mode === 'generator') {
    speed = input.rpm;
    emf = k * speed;
    terminal = emf - drop;
  } else {
    terminal = input.volts;
    emf = terminal - drop;
    speed = emf / k;
  }
  const torque = (poles * flux * z * ia) / (2 * Math.PI * paths);
  const developed = emf * ia;
  const copperLoss = ia * ia * ra;
  const terminalPower = terminal * ia;
  const efficiency = mode === 'motor' ? emf / terminal : terminal / emf;
  const wind = `${winding} winding, A = ${paths}`;
  const answer =
    mode === 'motor'
      ? `Back EMF Eb = V − Ia·Ra = ${sig(terminal)} − ${sig(drop)} = ${sig(emf)} V, so with a ${wind} the speed is N = 60·A·Eb/(P·φ·Z) = ${sig(speed)} rpm and the torque is ${sig(torque)} N·m (${sig(developed)} W converted).`
      : `Generated EMF E = P·φ·Z·N/(60·A) = ${sig(emf)} V with a ${wind}, so the terminal voltage is V = E − Ia·Ra = ${sig(terminal)} V and driving it takes ${sig(torque)} N·m (${sig(developed)} W converted).`;
  return { input, paths, emf, terminal, speed, drop, torque, developed, copperLoss, terminalPower, efficiency, answer };
}
