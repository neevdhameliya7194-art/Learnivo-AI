/**
 * Real gases with the van der Waals equation (p + an²/V²)(V − nb) = nRT: pressure against the
 * ideal gas, compressibility factor, critical point, and below the critical temperature the
 * saturation pressure from Maxwell's equal-area rule. Deterministic, no AI.
 */

/** Gas constant in L·bar/(mol·K). */
export const VDW_R = 0.0831446;
/** a in L²·bar/mol² and b in L/mol, from standard tables. */
export const VDW_GASES = {
  co2: { name: 'CO₂', a: 3.64, b: 0.04267 },
  n2: { name: 'N₂', a: 1.37, b: 0.0387 },
  o2: { name: 'O₂', a: 1.382, b: 0.03186 },
  nh3: { name: 'NH₃', a: 4.225, b: 0.03707 },
  h2o: { name: 'H₂O', a: 5.536, b: 0.03049 },
  h2: { name: 'H₂', a: 0.2476, b: 0.02661 },
} as const;
export type VdwGas = keyof typeof VDW_GASES;

export interface VdwInput {
  gas: VdwGas;
  /** Kelvin, litres and moles. */
  t: number;
  volume: number;
  n: number;
}

export interface VdwResult {
  input: VdwInput;
  /** Litres per mole. */
  v: number;
  critical: { t: number; p: number; v: number };
  boyle: number;
  /** Straight from the equation, even inside the liquid–vapour region. */
  equation: number;
  ideal: number;
  /** Pressure the gas really shows: the saturation pressure when liquid and vapour are both present. */
  p: number;
  z: number;
  /** Below the critical temperature: saturation pressure and the volumes of liquid and vapour. */
  saturation: { p: number; liquid: number; vapour: number } | null;
  phase: 'gas' | 'liquid' | 'both';
  /** Share of the moles that is vapour, when both are present. */
  dryness: number | null;
  lines: string[];
  answer: string;
}

export const showVdw = (x: number): string => String(Number((Math.abs(x) < 1e-12 ? 0 : x).toPrecision(4))).replace('-', '−');

export function vdwCritical(gas: VdwGas): { t: number; p: number; v: number } {
  const { a, b } = VDW_GASES[gas];
  return { t: (8 * a) / (27 * VDW_R * b), p: a / (27 * b * b), v: 3 * b };
}

export function vdwPressure(gas: VdwGas, t: number, v: number): number {
  const { a, b } = VDW_GASES[gas];
  return (VDW_R * t) / (v - b) - a / (v * v);
}

export function parseVdw(f: { gas: VdwGas; t: string; volume: string; n: string }): { values?: VdwInput; error?: string } {
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const [t, volume, n] = [num(f.t), num(f.volume), num(f.n)];
  const g = VDW_GASES[f.gas];
  const low = Math.ceil(0.5 * vdwCritical(f.gas).t);
  if (!(t >= low && t <= 5000)) return { error: `The temperature must be from ${low} to 5000 K for ${g.name}. Colder than that, the equation is a poor guide.` };
  if (!(n > 0 && n <= 10000)) return { error: 'The amount must be above 0 and at most 10000 mol.' };
  if (!(volume > 0 && volume <= 1e6)) return { error: 'The volume must be above 0 and at most 1000000 L.' };
  if (!(volume > 1.05 * n * g.b)) return { error: `The molecules alone fill nb = ${showVdw(n * g.b)} L, so the volume must be more than ${showVdw(1.05 * n * g.b)} L.` };
  return { values: { gas: f.gas, t, volume, n } };
}

/** Saturation state in reduced units (T, p and v divided by their critical values), for T below 1. */
export function vdwSaturation(tr: number): { p: number; liquid: number; vapour: number } {
  const p = (v: number) => (8 * tr) / (3 * v - 1) - 3 / (v * v);
  const slope = (v: number) => (-24 * tr) / (3 * v - 1) ** 2 + 6 / v ** 3;
  const cut = (f: (v: number) => number, lo: number, hi: number) => {
    const up = f(hi) > 0;
    for (let k = 0; k < 200; k++) {
      const mid = (lo + hi) / 2;
      if (f(mid) > 0 === up) hi = mid;
      else lo = mid;
    }
    return (lo + hi) / 2;
  };
  // The turning points of the loop, one on each side of the critical volume.
  const [low, high] = [cut(slope, 1 / 3 + 1e-9, 1), cut((v) => -slope(v), 1, 1000)];
  const area = (v: number) => (8 * tr * Math.log(3 * v - 1)) / 3 + 3 / v;
  const ends = (x: number) => {
    let far = high * 2;
    while (p(far) > x) far *= 2;
    return { liquid: cut((v) => x - p(v), 1 / 3 + 1e-9, low), vapour: cut((v) => x - p(v), high, far) };
  };
  let [lo, hi] = [Math.max(1e-9, p(low)), p(high)];
  for (let k = 0; k < 100; k++) {
    const mid = (lo + hi) / 2;
    const { liquid, vapour } = ends(mid);
    // Equal areas: the work along the loop matches the work at constant pressure.
    if (area(vapour) - area(liquid) > mid * (vapour - liquid)) lo = mid;
    else hi = mid;
  }
  const x = (lo + hi) / 2;
  return { p: x, ...ends(x) };
}

export function solveVdw(input: VdwInput): VdwResult {
  const { gas, t, volume, n } = input;
  const { name, a, b } = VDW_GASES[gas];
  const s = showVdw;
  const v = volume / n;
  const critical = vdwCritical(gas);
  const boyle = a / (VDW_R * b);
  const equation = vdwPressure(gas, t, v);
  const ideal = (VDW_R * t) / v;
  const tr = t / critical.t;
  let saturation: VdwResult['saturation'] = null;
  if (tr < 0.9999) {
    const x = vdwSaturation(tr);
    saturation = { p: x.p * critical.p, liquid: x.liquid * critical.v, vapour: x.vapour * critical.v };
  }
  const both = saturation !== null && v > saturation.liquid && v < saturation.vapour;
  const phase = both ? 'both' : saturation && v <= saturation.liquid ? 'liquid' : 'gas';
  const p = both ? saturation!.p : equation;
  const z = p / ideal;
  const dryness = both ? (v - saturation!.liquid) / (saturation!.vapour - saturation!.liquid) : null;
  const gap = (z - 1) * 100;
  return {
    input,
    v,
    critical,
    boyle,
    equation,
    ideal,
    p,
    z,
    saturation,
    phase,
    dryness,
    lines: [
      `Molar volume v = V/n = ${s(volume)}/${s(n)} = ${s(v)} L/mol.`,
      `Ideal gas: p = RT/v = 0.08314 × ${s(t)} / ${s(v)} = ${s(ideal)} bar.`,
      `Van der Waals: p = RT/(v − b) − a/v² = ${s((VDW_R * t) / (v - b))} − ${s(a / (v * v))} = ${s(equation)} bar.`,
      both
        ? `That point lies inside the liquid–vapour region, where the equation’s loop is not what happens. Maxwell’s equal-area rule puts the pressure at ${s(p)} bar, with liquid at ${s(saturation!.liquid)} and vapour at ${s(saturation!.vapour)} L/mol; ${s(dryness! * 100)}% of the moles are vapour.`
        : `The room taken by molecules raises the pressure by ${s((VDW_R * t) / (v - b) - ideal)} bar, and their attraction lowers it by ${s(a / (v * v))} bar.`,
      `Compressibility factor Z = pv/RT = ${s(z)}.`,
      `Critical point: T = 8a/27Rb = ${s(critical.t)} K, p = a/27b² = ${s(critical.p)} bar, v = 3b = ${s(critical.v)} L/mol. Boyle temperature a/Rb = ${s(boyle)} K.`,
    ],
    answer: both
      ? `${name} is part liquid, part vapour here, at ${s(p)} bar. An ideal gas would show ${s(ideal)} bar.`
      : `${name} ${phase === 'liquid' ? 'is a liquid here, at' : 'is at'} ${s(p)} bar. An ideal gas would show ${s(ideal)} bar, so Z = ${s(z)}${Math.abs(gap) < 0.05 ? ', almost ideal' : `: ${s(Math.abs(gap))}% ${gap > 0 ? 'higher' : 'lower'}`}.`,
  };
}
