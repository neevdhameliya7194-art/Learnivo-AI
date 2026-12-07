/**
 * Thermodynamics of an ideal gas in a closed system: the five standard processes with work,
 * heat, internal energy, enthalpy and entropy change, and the air-standard efficiency of the
 * Carnot, Otto and Diesel cycles. Deterministic, no AI. Constant specific heats.
 * Units: kPa, m³, K, kg, kJ.
 */

export interface Gas {
  name: string;
  /** Gas constant, kJ/kg·K. */
  R: number;
  /** Specific heat at constant volume, kJ/kg·K. */
  cv: number;
}
export const GASES = {
  air: { name: 'Air', R: 0.287, cv: 0.718 },
  n2: { name: 'Nitrogen', R: 0.2968, cv: 0.743 },
  o2: { name: 'Oxygen', R: 0.2598, cv: 0.658 },
  co2: { name: 'Carbon dioxide', R: 0.1889, cv: 0.657 },
  he: { name: 'Helium', R: 2.0769, cv: 3.1156 },
} as const satisfies Record<string, Gas>;
export type GasId = keyof typeof GASES;

export type Process = 'isothermal' | 'isobaric' | 'isochoric' | 'adiabatic' | 'polytropic';
export const PROCESS_INFO: Record<Process, { name: string; law: string; fixed: EndKind | null }> = {
  isothermal: { name: 'Isothermal', law: 'T constant, so PV = constant', fixed: 'T' },
  isobaric: { name: 'Isobaric', law: 'P constant, so V/T = constant', fixed: 'P' },
  isochoric: { name: 'Isochoric', law: 'V constant, so P/T = constant', fixed: 'V' },
  adiabatic: { name: 'Reversible adiabatic', law: 'no heat transfer, PV^γ = constant', fixed: null },
  polytropic: { name: 'Polytropic', law: 'PVⁿ = constant', fixed: null },
};
/** Which property of the final state is given. */
export type EndKind = 'P' | 'V' | 'T';

export interface ProcessInput {
  gas: Gas;
  mass: number;
  p1: number;
  t1: number;
  process: Process;
  /** Polytropic index; ignored for the other processes. */
  n: number;
  end: EndKind;
  value: number;
}

export interface ProcessResult {
  p1: number;
  v1: number;
  t1: number;
  p2: number;
  v2: number;
  t2: number;
  /** Index used: 1, 0, ∞ (as null), γ or n. */
  index: number | null;
  gamma: number;
  cp: number;
  /** Work done by the gas, kJ. */
  work: number;
  heat: number;
  dU: number;
  dH: number;
  dS: number;
  steps: string[];
  /** Points for a P–V sketch. */
  curve: { v: number; p: number }[];
}

export const sig4 = (v: number) => (Math.abs(v) < 5e-10 ? '0' : String(Number(v.toPrecision(4))).replace('-', '−'));

export function checkProcess(x: ProcessInput): string | null {
  if (!(x.mass > 0) || x.mass > 1e6) return 'The mass must be more than 0 kg.';
  if (!(x.p1 > 0) || x.p1 > 1e7) return 'The first pressure must be more than 0 kPa.';
  if (!(x.t1 > 0) || x.t1 > 1e5) return 'The first temperature must be above 0 K. For °C, add 273.15.';
  if (!(x.value > 0) || x.value > 1e9) return `The final ${x.end === 'P' ? 'pressure' : x.end === 'V' ? 'volume' : 'temperature'} must be more than 0.`;
  const fixed = PROCESS_INFO[x.process].fixed;
  if (fixed === x.end) return `In an ${PROCESS_INFO[x.process].name.toLowerCase()} process the ${fixed === 'P' ? 'pressure' : fixed === 'V' ? 'volume' : 'temperature'} does not change, so give one of the other two for the final state.`;
  if (x.process === 'polytropic') {
    if (!Number.isFinite(x.n) || x.n < 0 || x.n > 10) return 'The polytropic index n must be from 0 to 10.';
    if (Math.abs(x.n - 1) < 1e-9) return 'n = 1 is the isothermal process. Choose Isothermal instead.';
    if (x.n === 0 && x.end === 'P') return 'With n = 0 the pressure is constant, so give the final volume or temperature.';
  }
  return null;
}

export function analyseProcess(x: ProcessInput): ProcessResult {
  const { gas, mass: m, p1, t1 } = x;
  const { R, cv } = gas;
  const cp = cv + R;
  const gamma = cp / cv;
  const v1 = (m * R * t1) / p1;
  let p2 = p1;
  let v2 = v1;
  let t2 = t1;
  const steps: string[] = [`V₁ = mRT₁ ÷ P₁ = ${sig4(m)} × ${R} × ${sig4(t1)} ÷ ${sig4(p1)} = ${sig4(v1)} m³.`];
  const index = x.process === 'isothermal' ? 1 : x.process === 'isobaric' ? 0 : x.process === 'isochoric' ? null : x.process === 'adiabatic' ? gamma : x.n;
  if (x.process === 'isothermal') {
    if (x.end === 'P') ((p2 = x.value), (v2 = (v1 * p1) / p2));
    else ((v2 = x.value), (p2 = (p1 * v1) / v2));
    steps.push(`T₂ = T₁ = ${sig4(t1)} K. P₁V₁ = P₂V₂ gives ${x.end === 'P' ? `V₂ = ${sig4(v2)} m³` : `P₂ = ${sig4(p2)} kPa`}.`);
  } else if (x.process === 'isobaric') {
    if (x.end === 'V') ((v2 = x.value), (t2 = (t1 * v2) / v1));
    else ((t2 = x.value), (v2 = (v1 * t2) / t1));
    steps.push(`P₂ = P₁ = ${sig4(p1)} kPa. V₁/T₁ = V₂/T₂ gives ${x.end === 'V' ? `T₂ = ${sig4(t2)} K` : `V₂ = ${sig4(v2)} m³`}.`);
  } else if (x.process === 'isochoric') {
    if (x.end === 'P') ((p2 = x.value), (t2 = (t1 * p2) / p1));
    else ((t2 = x.value), (p2 = (p1 * t2) / t1));
    steps.push(`V₂ = V₁ = ${sig4(v1)} m³. P₁/T₁ = P₂/T₂ gives ${x.end === 'P' ? `T₂ = ${sig4(t2)} K` : `P₂ = ${sig4(p2)} kPa`}.`);
  } else {
    const n = index!;
    const sym = x.process === 'adiabatic' ? 'γ' : 'n';
    if (x.end === 'P') {
      p2 = x.value;
      v2 = v1 * (p1 / p2) ** (1 / n);
      t2 = (p2 * v2) / (m * R);
      steps.push(`${x.process === 'adiabatic' ? `γ = cp ÷ cv = ${sig4(cp)} ÷ ${cv} = ${sig4(gamma)}. ` : ''}V₂ = V₁ × (P₁/P₂)^(1/${sym}) = ${sig4(v2)} m³, and T₂ = P₂V₂ ÷ (mR) = ${sig4(t2)} K.`);
    } else if (x.end === 'V') {
      v2 = x.value;
      p2 = p1 * (v1 / v2) ** n;
      t2 = (p2 * v2) / (m * R);
      steps.push(`${x.process === 'adiabatic' ? `γ = cp ÷ cv = ${sig4(cp)} ÷ ${cv} = ${sig4(gamma)}. ` : ''}P₂ = P₁ × (V₁/V₂)^${sym} = ${sig4(p2)} kPa, and T₂ = P₂V₂ ÷ (mR) = ${sig4(t2)} K.`);
    } else {
      t2 = x.value;
      v2 = v1 * (t1 / t2) ** (1 / (n - 1));
      p2 = (m * R * t2) / v2;
      steps.push(`${x.process === 'adiabatic' ? `γ = cp ÷ cv = ${sig4(cp)} ÷ ${cv} = ${sig4(gamma)}. ` : ''}V₂ = V₁ × (T₁/T₂)^(1/(${sym} − 1)) = ${sig4(v2)} m³, and P₂ = mRT₂ ÷ V₂ = ${sig4(p2)} kPa.`);
    }
  }
  let work: number;
  if (x.process === 'isothermal') {
    work = m * R * t1 * Math.log(v2 / v1);
    steps.push(`Work W = mRT ln(V₂/V₁) = ${sig4(m)} × ${R} × ${sig4(t1)} × ln(${sig4(v2 / v1)}) = ${sig4(work)} kJ.`);
  } else if (x.process === 'isobaric') {
    work = p1 * (v2 - v1);
    steps.push(`Work W = P(V₂ − V₁) = ${sig4(p1)} × (${sig4(v2)} − ${sig4(v1)}) = ${sig4(work)} kJ.`);
  } else if (x.process === 'isochoric') {
    work = 0;
    steps.push('Work W = 0, because the volume does not change.');
  } else {
    const n = index!;
    work = (p1 * v1 - p2 * v2) / (n - 1);
    steps.push(`Work W = (P₁V₁ − P₂V₂) ÷ (${x.process === 'adiabatic' ? 'γ' : 'n'} − 1) = (${sig4(p1 * v1)} − ${sig4(p2 * v2)}) ÷ ${sig4(n - 1)} = ${sig4(work)} kJ.`);
  }
  const dU = m * cv * (t2 - t1);
  const dH = m * cp * (t2 - t1);
  const heat = x.process === 'adiabatic' ? 0 : dU + work;
  const dS = x.process === 'adiabatic' ? 0 : m * (cp * Math.log(t2 / t1) - R * Math.log(p2 / p1));
  steps.push(`ΔU = m·cv·(T₂ − T₁) = ${sig4(m)} × ${cv} × (${sig4(t2 - t1)}) = ${sig4(dU)} kJ.`);
  steps.push(x.process === 'adiabatic' ? `Heat Q = 0 (adiabatic), so W = −ΔU = ${sig4(-dU)} kJ, which agrees.` : `First law: Q = ΔU + W = ${sig4(dU)} + (${sig4(work)}) = ${sig4(heat)} kJ.`);
  steps.push(x.process === 'adiabatic' ? 'ΔS = 0: a reversible adiabatic process is isentropic.' : `ΔS = m(cp ln(T₂/T₁) − R ln(P₂/P₁)) = ${sig4(dS)} kJ/K.`);
  const curve = Array.from({ length: 25 }, (_, i) => {
    const v = v1 + ((v2 - v1) * i) / 24;
    const p = index === null ? p1 + ((p2 - p1) * i) / 24 : p1 * (v1 / v) ** index;
    return { v, p };
  });
  return { p1, v1, t1, p2, v2, t2, index, gamma, cp, work, heat, dU, dH, dS, steps, curve };
}

// ---------- Air-standard cycles ----------

export type Cycle = 'carnot' | 'otto' | 'diesel';
export interface CycleResult {
  efficiency: number;
  steps: string[];
}

export function carnot(tHot: number, tCold: number): CycleResult | { error: string } {
  if (!(tCold > 0) || !(tHot > 0)) return { error: 'Both temperatures must be above 0 K. For °C, add 273.15.' };
  if (tHot <= tCold) return { error: 'The source must be hotter than the sink.' };
  const efficiency = 1 - tCold / tHot;
  return { efficiency, steps: [`η = 1 − T_L ÷ T_H = 1 − ${sig4(tCold)} ÷ ${sig4(tHot)} = ${sig4(efficiency * 100)}%.`, `As a refrigerator between the same temperatures: COP = T_L ÷ (T_H − T_L) = ${sig4(tCold / (tHot - tCold))}. As a heat pump: COP = T_H ÷ (T_H − T_L) = ${sig4(tHot / (tHot - tCold))}.`] };
}

export function otto(r: number, gamma: number): CycleResult | { error: string } {
  if (!(r > 1) || r > 100) return { error: 'The compression ratio must be more than 1 (and at most 100).' };
  if (!(gamma > 1) || gamma > 2) return { error: 'γ must be between 1 and 2. For air it is 1.4.' };
  const efficiency = 1 - r ** (1 - gamma);
  return { efficiency, steps: [`η = 1 − 1 ÷ r^(γ − 1) = 1 − 1 ÷ ${sig4(r)}^${sig4(gamma - 1)} = 1 − ${sig4(r ** (1 - gamma))} = ${sig4(efficiency * 100)}%.`] };
}

export function diesel(r: number, cutoff: number, gamma: number): CycleResult | { error: string } {
  if (!(r > 1) || r > 100) return { error: 'The compression ratio must be more than 1 (and at most 100).' };
  if (!(gamma > 1) || gamma > 2) return { error: 'γ must be between 1 and 2. For air it is 1.4.' };
  if (!(cutoff > 1) || cutoff >= r) return { error: 'The cut-off ratio must be more than 1 and less than the compression ratio.' };
  const factor = (cutoff ** gamma - 1) / (gamma * (cutoff - 1));
  const efficiency = 1 - r ** (1 - gamma) * factor;
  return {
    efficiency,
    steps: [
      `(r_c^γ − 1) ÷ (γ(r_c − 1)) = (${sig4(cutoff ** gamma)} − 1) ÷ (${sig4(gamma)} × ${sig4(cutoff - 1)}) = ${sig4(factor)}.`,
      `η = 1 − (1 ÷ r^(γ − 1)) × ${sig4(factor)} = 1 − ${sig4(r ** (1 - gamma))} × ${sig4(factor)} = ${sig4(efficiency * 100)}%.`,
      `An Otto cycle with the same compression ratio would reach ${sig4((1 - r ** (1 - gamma)) * 100)}%: the Diesel cycle is lower at equal r, but real diesel engines run at a much higher r.`,
    ],
  };
}
