/**
 * Three-phase induction motor: slip and the torque–slip (torque–speed) curve from the rotor circuit,
 * with the stator impedance neglected (the usual first textbook model):
 *   Ns = 120 f / P,  s = (Ns − N) / Ns,  I2 = s E2 / √(R2² + (s X2)²),
 *   T = 3 s E2² R2 / (ωs (R2² + (s X2)²)),  maximum at s_m = R2 / X2 with T_max = 3 E2² / (2 ωs X2).
 * E2, R2 and X2 are per phase of the rotor at standstill. Deterministic, no AI.
 */

export const INDUCTION_LIMITS = { maxPoles: 48, maxHz: 400, maxE2: 10000, maxR: 100 } as const;

export interface InductionInput {
  poles: number;
  hz: number;
  e2: number;
  r2: number;
  x2: number;
  /** Rotor speed in rpm. */
  rpm: number;
}

export interface InductionResult {
  input: InductionInput;
  /** Synchronous speed, rpm. */
  ns: number;
  /** Synchronous angular speed, rad/s. */
  ws: number;
  slip: number;
  rotorHz: number;
  /** Rotor current per phase, A. */
  i2: number;
  torque: number;
  startTorque: number;
  startCurrent: number;
  slipMax: number;
  maxTorque: number;
  /** Speed at maximum torque, rpm (0 when the maximum lies at or beyond standstill). */
  rpmMax: number;
  /** Air-gap (rotor input) power, rotor copper loss and gross mechanical power, W. */
  airGap: number;
  copperLoss: number;
  mech: number;
  answer: string;
}

const sig = (v: number) => (Math.abs(v) < 5e-10 ? '0' : String(Number(v.toPrecision(4))).replace('-', '−'));

function num(text: string): number | undefined {
  const t = text.trim().replace(/[−–]/g, '-');
  if (!/^[-+]?(\d+\.?\d*|\.\d+)$/.test(t)) return undefined;
  return Number(t);
}

/** Torque at slip s for the given machine, N·m. */
export function inductionTorque(input: Pick<InductionInput, 'e2' | 'r2' | 'x2'>, ws: number, s: number): number {
  const { e2, r2, x2 } = input;
  return (3 * s * e2 * e2 * r2) / (ws * (r2 * r2 + s * s * x2 * x2));
}

export function parseInduction(poles: string, hz: string, e2: string, r2: string, x2: string, rpm: string): { values?: InductionInput; error?: string } {
  const P = num(poles);
  if (P === undefined || !Number.isInteger(P) || P < 2 || P > INDUCTION_LIMITS.maxPoles || P % 2) return { error: `The number of poles is an even whole number from 2 to ${INDUCTION_LIMITS.maxPoles}.` };
  const f = num(hz);
  if (f === undefined || f <= 0 || f > INDUCTION_LIMITS.maxHz) return { error: `The supply frequency is more than 0 and at most ${INDUCTION_LIMITS.maxHz} Hz.` };
  const e = num(e2);
  if (e === undefined || e <= 0 || e > INDUCTION_LIMITS.maxE2) return { error: `The rotor EMF per phase at standstill is more than 0 and at most ${INDUCTION_LIMITS.maxE2} V.` };
  const r = num(r2);
  const x = num(x2);
  if (r === undefined || x === undefined || r <= 0 || x <= 0 || r > INDUCTION_LIMITS.maxR || x > INDUCTION_LIMITS.maxR) return { error: `R2 and X2 are each more than 0 and at most ${INDUCTION_LIMITS.maxR} Ω.` };
  const n = num(rpm);
  const ns = (120 * f) / P;
  if (n === undefined || n < 0) return { error: 'The rotor speed is a number of rpm, 0 or more.' };
  if (n >= ns) return { error: `For motor action the rotor turns slower than the synchronous speed Ns = ${sig(ns)} rpm.` };
  return { values: { poles: P, hz: f, e2: e, r2: r, x2: x, rpm: n } };
}

export function solveInduction(input: InductionInput): InductionResult {
  const { poles, hz, e2, r2, x2, rpm } = input;
  const ns = (120 * hz) / poles;
  const ws = (2 * Math.PI * ns) / 60;
  const slip = (ns - rpm) / ns;
  const z = (s: number) => Math.sqrt(r2 * r2 + s * s * x2 * x2);
  const i2 = (slip * e2) / z(slip);
  const torque = inductionTorque(input, ws, slip);
  const startTorque = inductionTorque(input, ws, 1);
  const startCurrent = e2 / z(1);
  const slipMax = r2 / x2;
  const maxTorque = (3 * e2 * e2) / (2 * ws * x2);
  const rpmMax = Math.max(0, ns * (1 - slipMax));
  const airGap = torque * ws;
  const copperLoss = slip * airGap;
  const mech = airGap - copperLoss;
  const where =
    slipMax > 1
      ? `the peak ${sig(maxTorque)} N·m would need s_m = R2/X2 = ${sig(slipMax)}, beyond standstill, so the largest motoring torque is the starting torque ${sig(startTorque)} N·m`
      : slipMax === 1
        ? `the maximum ${sig(maxTorque)} N·m comes at standstill (s_m = R2/X2 = 1), so the motor starts with its maximum torque`
        : `the maximum ${sig(maxTorque)} N·m comes at ${sig(rpmMax)} rpm (s_m = R2/X2 = ${sig(slipMax)})`;
  const answer = `Ns = ${sig(ns)} rpm and s = ${sig(slip)}, so the rotor current alternates at ${sig(slip * hz)} Hz. Torque ${sig(torque)} N·m = ${sig(torque / maxTorque)} × T_max; ${where}.`;
  return { input, ns, ws, slip, rotorHz: slip * hz, i2, torque, startTorque, startCurrent, slipMax, maxTorque, rpmMax, airGap, copperLoss, mech, answer };
}

/** Points on the torque–speed curve from standstill (speed 0) to synchronous speed. */
export function inductionCurve(res: InductionResult, n = 120): { rpm: number; torque: number }[] {
  return Array.from({ length: n + 1 }, (_, k) => {
    const rpm = (res.ns * k) / n;
    return { rpm, torque: inductionTorque(res.input, res.ws, (res.ns - rpm) / res.ns) };
  });
}
