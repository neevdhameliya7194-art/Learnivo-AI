/**
 * A reciprocating air compressor with one to four stages, polytropic compression pVⁿ = constant,
 * perfect intercooling (air cooled back to the suction temperature between stages) and equal
 * pressure ratios in every stage (the ratio that needs the least work). From the suction and
 * delivery pressures, suction temperature, index n, air drawn in per minute and the clearance of
 * the first stage: the work and power, delivery temperature, isothermal work and efficiency, the
 * saving over one stage, intercooler heat and volumetric efficiency. Deterministic, no AI.
 */

export interface AircompInput {
  /** Suction pressure, kPa (absolute). */
  p1: number;
  /** Delivery pressure, kPa (absolute). */
  p2: number;
  /** Suction temperature, °C. */
  t1: number;
  /** Polytropic index n. */
  n: number;
  /** Air drawn in, m³/min at suction conditions. */
  v: number;
  /** Number of stages, 1 to 4. */
  stages: number;
  /** Clearance volume of the first stage, % of the swept volume. */
  clearance: number;
}

export interface AircompResult {
  input: AircompInput;
  t1K: number;
  ratio: number;
  /** Pressure ratio of each stage. */
  stageRatio: number;
  /** Suction, intermediate and delivery pressures, kPa. */
  pressures: number[];
  /** Mass of air, kg/min. */
  mass: number;
  /** Work, kJ/min, and power, kW, with the chosen stages. */
  work: number;
  power: number;
  /** Delivery temperature of every stage, K. */
  t2K: number;
  isoWork: number;
  isoEff: number;
  /** Work in one stage, kJ/min, and its delivery temperature, K. */
  singleWork: number;
  singleT2K: number;
  /** Work for comparison: one stage if staged, two stages if single (kJ/min). */
  otherWork: number;
  otherStages: number;
  /** Heat removed in each intercooler, kJ/min. */
  intercooler: number;
  /** Volumetric efficiency of the first stage (0 to 1) and the swept volume it needs, m³/min. */
  volEff: number;
  swept: number;
  lines: string[];
  answer: string;
}

/** Gas constant and specific heat at constant pressure of air, kJ/(kg·K). */
export const AIR_R = 0.287;
export const AIR_CP = 1.005;

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showAircomp = s4;
/** Kelvin to 0.01 K, so 300.15 is not shown as 300.2. */
const k2 = (x: number) => String(Math.round(x * 100) / 100).replace('-', '−');

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim().replace(/[−–]/g, '-');
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${s4(lo)} and ${s4(hi)}.` };
  return { value: v };
}

/** Work of N equal stages with perfect intercooling, kJ per minute (p in kPa, V in m³/min). */
export function aircompWork(p1: number, p2: number, n: number, v: number, stages: number): number {
  const e = (n - 1) / n;
  return stages * (n / (n - 1)) * p1 * v * (Math.pow(p2 / p1, e / stages) - 1);
}

/** Volumetric efficiency 1 + c − c·rˢ^(1/n) of a stage with clearance fraction c and stage ratio rs. */
export function aircompVolEff(clearancePct: number, stageRatio: number, n: number): number {
  const c = clearancePct / 100;
  return 1 + c - c * Math.pow(stageRatio, 1 / n);
}

export function parseAircomp(p1: string, p2: string, t1: string, n: string, v: string, stages: string, clearance: string): { values?: AircompInput; error?: string } {
  const a = num(p1, 'the suction pressure (kPa)', 10, 5000);
  if (a.error) return { error: a.error };
  const b = num(p2, 'the delivery pressure (kPa)', 10, 50000);
  if (b.error) return { error: b.error };
  const c = num(t1, 'the suction temperature (°C)', -50, 100);
  if (c.error) return { error: c.error };
  const d = num(n, 'the index n', 1.05, 1.67);
  if (d.error) return { error: d.error };
  const e = num(v, 'the air drawn in (m³/min)', 0.001, 10000);
  if (e.error) return { error: e.error };
  const f = num(stages, 'the number of stages', 1, 4);
  if (f.error) return { error: f.error };
  if (!Number.isInteger(f.value)) return { error: 'The number of stages must be a whole number from 1 to 4.' };
  const g = num(clearance, 'the clearance (%)', 0, 20);
  if (g.error) return { error: g.error };
  if (b.value! <= a.value!) return { error: 'The delivery pressure must be higher than the suction pressure.' };
  if (b.value! / a.value! > 300) return { error: 'Keep the overall pressure ratio at 300 or less.' };
  const rs = Math.pow(b.value! / a.value!, 1 / f.value!);
  if (aircompVolEff(g.value!, rs, d.value!) < 0.05) {
    return { error: `With ${s4(g.value!)}% clearance the first stage would re-expand almost all its air and deliver next to nothing; use less clearance or more stages.` };
  }
  return { values: { p1: a.value!, p2: b.value!, t1: c.value!, n: d.value!, v: e.value!, stages: f.value!, clearance: g.value! } };
}

export function solveAircomp(input: AircompInput): AircompResult {
  const { p1, p2, t1, n, v, stages, clearance } = input;
  const t1K = t1 + 273.15;
  const ratio = p2 / p1;
  const stageRatio = Math.pow(ratio, 1 / stages);
  const pressures = Array.from({ length: stages + 1 }, (_, i) => (i === stages ? p2 : p1 * Math.pow(stageRatio, i)));
  const mass = (p1 * v) / (AIR_R * t1K);
  const e = (n - 1) / n;
  const tempRatio = Math.pow(stageRatio, e);
  const work = aircompWork(p1, p2, n, v, stages);
  const power = work / 60;
  const t2K = t1K * tempRatio;
  const isoWork = p1 * v * Math.log(ratio);
  const isoEff = isoWork / work;
  const singleWork = aircompWork(p1, p2, n, v, 1);
  const singleT2K = t1K * Math.pow(ratio, e);
  const otherStages = stages === 1 ? 2 : 1;
  const otherWork = aircompWork(p1, p2, n, v, otherStages);
  const intercooler = stages > 1 ? mass * AIR_CP * (t2K - t1K) : 0;
  const volEff = aircompVolEff(clearance, stageRatio, n);
  const swept = v / volEff;
  const toC = (k: number) => s4(k - 273.15);
  const nFactor = n / (n - 1);
  const lines = [
    stages === 1
      ? `Pressure ratio p2/p1 = ${s4(p2)} ÷ ${s4(p1)} = ${s4(ratio)}, all in one stage`
      : `Pressure ratio p2/p1 = ${s4(p2)} ÷ ${s4(p1)} = ${s4(ratio)}; with ${stages} equal stages each compresses by ${s4(ratio)}^(1/${stages}) = ${s4(stageRatio)}`,
    `Stage pressures: ${pressures.map(s4).join(' → ')} kPa`,
    `Mass of air: m = p1V ÷ (R T1) = ${s4(p1)} × ${s4(v)} ÷ (0.287 × ${k2(t1K)}) = ${s4(mass)} kg/min`,
    `Work: W = ${stages > 1 ? `${stages} × ` : ''}n/(n − 1) × p1V × (${s4(stageRatio)}^((n − 1)/n) − 1) = ${stages > 1 ? `${stages} × ` : ''}${s4(nFactor)} × ${s4(p1 * v)} × (${s4(tempRatio)} − 1) = ${s4(work)} kJ/min, so the power is ${s4(power)} kW`,
    `Delivery temperature${stages > 1 ? ' of every stage' : ''}: T2 = T1 × ${s4(stageRatio)}^((n − 1)/n) = ${k2(t1K)} × ${s4(tempRatio)} = ${k2(t2K)} K (${toC(t2K)} °C)`,
    `Isothermal work: p1V ln(p2/p1) = ${s4(p1 * v)} × ln ${s4(ratio)} = ${s4(isoWork)} kJ/min; isothermal efficiency = ${s4(isoWork)} ÷ ${s4(work)} = ${s4(isoEff * 100)}%`,
    stages === 1
      ? `With 2 stages and perfect intercooling it would need ${s4(otherWork)} kJ/min, ${s4(((work - otherWork) / work) * 100)}% less`
      : `In one stage it would need ${s4(singleWork)} kJ/min and deliver at ${toC(singleT2K)} °C; staging saves ${s4(((singleWork - work) / singleWork) * 100)}%`,
    stages === 1
      ? 'One stage has no intercooler: the heat of compression leaves with the hot air or through the cylinder walls'
      : `Heat removed in ${stages > 2 ? `each of the ${stages - 1} intercoolers` : 'the intercooler'}: m cp (T2 − T1) = ${s4(mass)} × 1.005 × ${s4(t2K - t1K)} = ${s4(intercooler)} kJ/min (${s4(intercooler / 60)} kW)`,
    clearance === 0
      ? 'No clearance: the volumetric efficiency is 100% and the swept volume equals the air drawn in'
      : `Volumetric efficiency of the first stage: ηv = 1 + c − c × ${s4(stageRatio)}^(1/n) = 1 + ${s4(clearance / 100)} − ${s4(clearance / 100)} × ${s4(Math.pow(stageRatio, 1 / n))} = ${s4(volEff * 100)}%, so it must sweep ${s4(v)} ÷ ${s4(volEff)} = ${s4(swept)} m³/min`,
  ];
  const answer = `Needs ${s4(power)} kW in ${stages} stage${stages > 1 ? 's' : ''}; air leaves ${stages > 1 ? 'each stage ' : ''}at ${toC(t2K)} °C and the isothermal efficiency is ${s4(isoEff * 100)}%.`;
  return { input, t1K, ratio, stageRatio, pressures, mass, work, power, t2K, isoWork, isoEff, singleWork, singleT2K, otherWork, otherStages, intercooler, volEff, swept, lines, answer };
}
