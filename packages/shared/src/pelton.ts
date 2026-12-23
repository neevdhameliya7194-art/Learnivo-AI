/**
 * Pelton wheel: main sizes and power.
 *   V1 = Cv √(2gH)     u = Ku √(2gH)     D = 60u / (πN)     Q = z · (π/4) d² · V1
 *   power given to the runner = ρQ (V1 − u)(1 + k cos β) u,   β = 180° − deflection, k = bucket friction factor
 *   hydraulic efficiency = that power ÷ (½ρQV1²);  overall = shaft power ÷ (ρgQH)
 *   specific speed for one jet Ns = N √(P/z) / H^(5/4), P in kW
 * Deterministic, no AI.
 */

export const PELTON_G = 9.81;

export interface PeltonInput {
  /** Net head, m. */
  head: number;
  /** Total flow, m³/s. */
  flow: number;
  rpm: number;
  jets: number;
  cv: number;
  ku: number;
  /** Angle by which the bucket turns the jet, degrees. */
  deflection: number;
  k: number;
  /** Mechanical efficiency, %. */
  mech: number;
}

export interface PeltonResult {
  input: PeltonInput;
  v1: number;
  u: number;
  /** Runner and jet diameters, m. */
  runner: number;
  jet: number;
  /** Jet ratio D/d. */
  ratio: number;
  buckets: number;
  /** W. */
  runnerPower: number;
  shaftPower: number;
  hydraulic: number;
  /** Hydraulic efficiency at the best speed, u = V1/2. */
  best: number;
  overall: number;
  specific: number;
  warnings: string[];
  working: string[];
  answer: string;
}

export function showPelton(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Hydraulic efficiency for a bucket speed of x times the jet speed. */
export function peltonHydraulic(x: number, k: number, deflection: number): number {
  return 2 * x * (1 - x) * (1 + k * Math.cos(((180 - deflection) * Math.PI) / 180));
}

export function parsePelton(t: Record<keyof PeltonInput, string>): { values?: PeltonInput; error?: string } {
  const num = (s: string) => (/^\d*\.?\d+$/.test(s.trim()) ? Number(s) : NaN);
  const v: PeltonInput = { head: num(t.head), flow: num(t.flow), rpm: num(t.rpm), jets: num(t.jets), cv: num(t.cv), ku: num(t.ku), deflection: num(t.deflection), k: num(t.k), mech: num(t.mech) };
  if (!(v.head >= 10 && v.head <= 2000)) return { error: 'The net head must be from 10 to 2000 m.' };
  if (!(v.flow >= 0.001 && v.flow <= 100)) return { error: 'The flow must be from 0.001 to 100 m³/s.' };
  if (!(v.rpm >= 20 && v.rpm <= 3600)) return { error: 'The speed must be from 20 to 3600 rpm.' };
  if (!(Number.isInteger(v.jets) && v.jets >= 1 && v.jets <= 6)) return { error: 'A Pelton wheel has 1 to 6 jets.' };
  if (!(v.cv >= 0.8 && v.cv <= 1)) return { error: 'The nozzle coefficient Cv must be from 0.8 to 1.' };
  if (!(v.ku >= 0.1 && v.ku < v.cv)) return { error: `The speed ratio Ku must be from 0.1 to less than Cv = ${v.cv}, or the buckets run away from the jet.` };
  if (!(v.deflection >= 90 && v.deflection <= 180)) return { error: 'The buckets turn the jet by 90 to 180 degrees.' };
  if (!(v.k >= 0.5 && v.k <= 1)) return { error: 'The bucket factor k must be from 0.5 to 1.' };
  if (!(v.mech >= 50 && v.mech <= 100)) return { error: 'The mechanical efficiency must be from 50 to 100 %.' };
  return { values: v };
}

export function solvePelton(input: PeltonInput): PeltonResult {
  const { head, flow, rpm, jets, cv, ku, deflection, k, mech } = input;
  const f = showPelton;
  const ideal = Math.sqrt(2 * PELTON_G * head);
  const v1 = cv * ideal;
  const u = ku * ideal;
  const runner = (60 * u) / (Math.PI * rpm);
  const jet = Math.sqrt((4 * flow) / (Math.PI * jets * v1));
  const ratio = runner / jet;
  const buckets = Math.round(15 + ratio / 2);
  const beta = 180 - deflection;
  const runnerPower = 1000 * flow * (v1 - u) * (1 + k * Math.cos((beta * Math.PI) / 180)) * u;
  const shaftPower = (runnerPower * mech) / 100;
  const hydraulic = peltonHydraulic(u / v1, k, deflection);
  const overall = shaftPower / (1000 * PELTON_G * flow * head);
  const specific = (rpm * Math.sqrt(shaftPower / 1000 / jets)) / head ** 1.25;
  const warnings: string[] = [];
  if (ratio < 9) warnings.push(`The jet ratio D/d is only ${f(ratio)}. Below about 9 the buckets are too large for the wheel: use more jets or a lower speed.`);
  else if (ratio > 20) warnings.push(`The jet ratio D/d is ${f(ratio)}. The wheel is large for its thin jet: use fewer jets or a higher speed.`);
  const working = [
    `√(2gH) = √(2 × 9.81 × ${f(head)}) = ${f(ideal)} m/s. Jet V1 = ${cv} × ${f(ideal)} = ${f(v1)} m/s. Buckets u = ${ku} × ${f(ideal)} = ${f(u)} m/s.`,
    `D = 60u ÷ (πN) = 60 × ${f(u)} ÷ (π × ${f(rpm)}) = ${f(runner)} m.`,
    `Each jet carries ${f(flow)} ÷ ${jets} = ${f(flow / jets)} m³/s, so d = √(4 × ${f(flow / jets)} ÷ (π × ${f(v1)})) = ${f(jet * 1000)} mm.`,
    `D/d = ${f(ratio)}. Buckets: 15 + D/(2d) ≈ ${buckets}.`,
    `Runner power = ρQ(V1 − u)(1 + k cos ${f(beta)}°)u = 1000 × ${f(flow)} × ${f(v1 - u)} × ${f(1 + k * Math.cos((beta * Math.PI) / 180))} × ${f(u)} = ${f(runnerPower / 1000)} kW.`,
    `Shaft power = ${f(runnerPower / 1000)} × ${f(mech)}% = ${f(shaftPower / 1000)} kW. The water brings ρgQH = ${f(PELTON_G * flow * head)} kW.`,
    `Specific speed of one jet: N√P ÷ H^1.25 = ${f(specific)} (P in kW).`,
  ];
  const answer = `${f(shaftPower / 1000)} kW at the shaft, ${(overall * 100).toFixed(1)}% overall. The wheel measures ${f(runner)} m across, with ${jets === 1 ? 'one jet' : `${jets} jets`} of ${f(jet * 1000)} mm and about ${buckets} buckets.`;
  return { input, v1, u, runner, jet, ratio, buckets, runnerPower, shaftPower, hydraulic, best: peltonHydraulic(0.5, k, deflection), overall, specific, warnings, working, answer };
}
