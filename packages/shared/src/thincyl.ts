/**
 * Thin pressure vessels: hoop and longitudinal stress in a thin cylinder (σh = pd/2tηl,
 * σl = pd/4tηc) and the single stress in a thin sphere (σ = pd/4tη), the largest shear stress,
 * the strains from Hooke's law with Poisson's ratio, the changes in diameter, length and volume,
 * and the least thickness for an allowable stress.
 * Pressure in MPa (N/mm²), sizes in mm, length in m, E in GPa, volumes in litres.
 * Deterministic, no AI.
 */

export type ThinShape = 'cylinder' | 'sphere';

export const THIN_SHAPES: { id: ThinShape; name: string }[] = [
  { id: 'cylinder', name: 'Thin cylinder' },
  { id: 'sphere', name: 'Thin sphere' },
];

export interface ThinInput {
  shape: ThinShape;
  /** Internal pressure, MPa. */
  pressure: number;
  /** Internal diameter, mm. */
  diameter: number;
  /** Wall thickness, mm. */
  thickness: number;
  /** Length of a cylinder, m (unused for a sphere). */
  length: number;
  /** Young's modulus, GPa. */
  modulus: number;
  poisson: number;
  /** Allowable tensile stress, MPa. */
  allowable: number;
  /** Efficiency of the longitudinal joint (sphere: of its joint), 0 to 1. */
  etaL: number;
  /** Efficiency of the circumferential joint, 0 to 1 (cylinder only). */
  etaC: number;
}

export interface ThinResult {
  input: ThinInput;
  /** Hoop and longitudinal stress at the joints, MPa (sphere: both equal). */
  hoop: number;
  longitudinal: number;
  /** Largest in-plane shear (σh − σl)/2 and largest shear including the radial direction σh/2, MPa. */
  shearPlane: number;
  shearMax: number;
  /** Strains (from the stresses in the solid plate). */
  strainHoop: number;
  strainLong: number;
  strainVol: number;
  /** Changes in diameter and length, mm; volume and its change, litres. */
  dDiameter: number;
  dLength: number;
  volume: number;
  dVolume: number;
  /** Least thickness for the allowable stress, mm. */
  tRequired: number;
  safe: boolean;
  thin: boolean;
  steps: string[];
  answer: string;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** Four significant figures; very large or small values as a power of ten; "−" for negatives. */
export function showThin(x: number): string {
  if (x === 0) return '0';
  const abs = Number(Math.abs(x).toPrecision(4));
  if (abs >= 1e6 || abs < 1e-3) {
    let e = Math.floor(Math.log10(abs));
    let m = Number((abs / 10 ** e).toPrecision(4));
    if (m >= 10) {
      m /= 10;
      e += 1;
    }
    const p = `${e < 0 ? '⁻' : ''}${String(Math.abs(e))
      .split('')
      .map((ch) => SUP[Number(ch)])
      .join('')}`;
    return `${x < 0 ? '−' : ''}${m} × 10${p}`;
  }
  return `${x < 0 ? '−' : ''}${abs}`;
}

export interface ThinFields {
  pressure: string;
  diameter: string;
  thickness: string;
  length: string;
  modulus: string;
  poisson: string;
  allowable: string;
  etaL: string;
  etaC: string;
}

export function parseThin(shape: ThinShape, t: ThinFields): { values?: ThinInput; error?: string } {
  const num = (s: string) => (/^(\d+(\.\d+)?|\.\d+)$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const need = (s: string, what: string, example: string, max: number): number | string => {
    const v = num(s);
    if (Number.isNaN(v) || v <= 0) return `Type ${what} as a positive number, like ${example}.`;
    if (v > max) return `Use ${what} of at most ${max.toLocaleString('en-US')}.`;
    return v;
  };
  const pressure = need(t.pressure, 'the internal pressure in MPa', '2.5', 1000);
  if (typeof pressure === 'string') return { error: pressure };
  const diameter = need(t.diameter, 'the internal diameter in mm', '800', 100000);
  if (typeof diameter === 'string') return { error: diameter };
  const thickness = need(t.thickness, 'the wall thickness in mm', '10', 10000);
  if (typeof thickness === 'string') return { error: thickness };
  if (thickness * 2 >= diameter) return { error: `A wall ${showThin(thickness)} mm thick is too thick for a ${showThin(diameter)} mm vessel; thin-shell formulas need the thickness well under the diameter.` };
  let length = 0;
  if (shape === 'cylinder') {
    const v = need(t.length, 'the length in m', '3', 1000);
    if (typeof v === 'string') return { error: v };
    length = v;
  }
  const modulus = need(t.modulus, "Young's modulus E in GPa", '200 for steel', 2000);
  if (typeof modulus === 'string') return { error: modulus };
  const pv = num(t.poisson);
  if (Number.isNaN(pv)) return { error: "Type Poisson's ratio as a number, like 0.3." };
  if (pv >= 0.5) return { error: "Poisson's ratio must be less than 0.5." };
  const allowable = need(t.allowable, 'the allowable stress in MPa', '120', 10000);
  if (typeof allowable === 'string') return { error: allowable };
  const eff = (s: string, what: string): number | string => {
    const v = num(s);
    if (Number.isNaN(v) || v <= 0 || v > 1) return `Type the ${what} as a fraction from 0 to 1, like 0.8 (1 for a seamless shell).`;
    return v;
  };
  const etaL = eff(t.etaL, shape === 'sphere' ? 'joint efficiency' : 'longitudinal joint efficiency');
  if (typeof etaL === 'string') return { error: etaL };
  let etaC = 1;
  if (shape === 'cylinder') {
    const v = eff(t.etaC, 'circumferential joint efficiency');
    if (typeof v === 'string') return { error: v };
    etaC = v;
  }
  return { values: { shape, pressure, diameter, thickness, length, modulus, poisson: pv, allowable, etaL, etaC } };
}

export function solveThin(input: ThinInput): ThinResult {
  const { shape, pressure: p, diameter: d, thickness: t, length, modulus, poisson: nu, allowable, etaL, etaC } = input;
  const n = showThin;
  const E = modulus * 1000;
  const steps: string[] = [];
  const thin = d / t >= 20;
  steps.push(thin ? `d/t = ${n(d)}/${n(t)} = ${n(d / t)} ≥ 20, so the thin-shell formulas apply (stress taken as uniform through the wall).` : `d/t = ${n(d)}/${n(t)} = ${n(d / t)} is below 20: the wall is not thin, so these results are rough (use Lamé's thick-cylinder equations).`);
  let hoop: number;
  let longitudinal: number;
  let strainHoop: number;
  let strainLong: number;
  let strainVol: number;
  let volume: number;
  let tRequired: number;
  if (shape === 'cylinder') {
    hoop = (p * d) / (2 * t * etaL);
    longitudinal = (p * d) / (4 * t * etaC);
    steps.push(`Hoop stress σh = pd/(2tηl) = ${n(p)} × ${n(d)}/(2 × ${n(t)} × ${n(etaL)}) = ${n(hoop)} MPa.`);
    steps.push(`Longitudinal stress σl = pd/(4tηc) = ${n(p)} × ${n(d)}/(4 × ${n(t)} × ${n(etaC)}) = ${n(longitudinal)} MPa.`);
    // Strains use the stresses in the solid plate, away from the joints.
    const sh = (p * d) / (2 * t);
    const sl = (p * d) / (4 * t);
    strainHoop = (sh - nu * sl) / E;
    strainLong = (sl - nu * sh) / E;
    strainVol = 2 * strainHoop + strainLong;
    steps.push(`Strains in the plate (σh = ${n(sh)}, σl = ${n(sl)} MPa): εh = (σh − νσl)/E = (${n(sh)} − ${n(nu)} × ${n(sl)})/${n(E)} = ${n(strainHoop)}; εl = (σl − νσh)/E = ${n(strainLong)}.`);
    steps.push(`Volumetric strain εv = 2εh + εl = ${n(strainVol)}.`);
    volume = ((Math.PI * d * d) / 4) * length * 1000 * 1e-6;
    tRequired = Math.max((p * d) / (2 * allowable * etaL), (p * d) / (4 * allowable * etaC));
    steps.push(`Least thickness for ${n(allowable)} MPa: the larger of pd/(2σηl) = ${n((p * d) / (2 * allowable * etaL))} mm and pd/(4σηc) = ${n((p * d) / (4 * allowable * etaC))} mm, so t = ${n(tRequired)} mm.`);
  } else {
    hoop = (p * d) / (4 * t * etaL);
    longitudinal = hoop;
    steps.push(`Stress in every direction σ = pd/(4tη) = ${n(p)} × ${n(d)}/(4 × ${n(t)} × ${n(etaL)}) = ${n(hoop)} MPa.`);
    const s0 = (p * d) / (4 * t);
    strainHoop = (s0 * (1 - nu)) / E;
    strainLong = strainHoop;
    strainVol = 3 * strainHoop;
    steps.push(`Strain in the plate (σ = ${n(s0)} MPa): ε = σ(1 − ν)/E = ${n(s0)} × ${n(1 - nu)}/${n(E)} = ${n(strainHoop)}.`);
    steps.push(`Volumetric strain εv = 3ε = ${n(strainVol)}.`);
    volume = ((Math.PI * d ** 3) / 6) * 1e-6;
    tRequired = (p * d) / (4 * allowable * etaL);
    steps.push(`Least thickness for ${n(allowable)} MPa: t = pd/(4ση) = ${n(tRequired)} mm.`);
  }
  const shearPlane = (hoop - longitudinal) / 2;
  const shearMax = hoop / 2;
  steps.push(`Largest shear stress: in the wall plane (σh − σl)/2 = ${n(shearPlane)} MPa; counting the radial direction (stress about 0) σh/2 = ${n(shearMax)} MPa.`);
  const dDiameter = strainHoop * d;
  const dLength = strainLong * length * 1000;
  const dVolume = strainVol * volume;
  steps.push(
    shape === 'cylinder'
      ? `Changes: δd = εh·d = ${n(dDiameter)} mm, δL = εl·L = ${n(dLength)} mm; volume πd²L/4 = ${n(volume)} L grows by εv·V = ${n(dVolume)} L.`
      : `Changes: δd = ε·d = ${n(dDiameter)} mm; volume πd³/6 = ${n(volume)} L grows by εv·V = ${n(dVolume)} L.`,
  );
  const safe = hoop <= allowable;
  const answer =
    shape === 'cylinder'
      ? `Hoop ${n(hoop)} MPa, longitudinal ${n(longitudinal)} MPa (${safe ? 'within' : 'over'} the ${n(allowable)} MPa allowed); volume grows by ${n(dVolume)} L.`
      : `Stress ${n(hoop)} MPa in every direction (${safe ? 'within' : 'over'} the ${n(allowable)} MPa allowed); volume grows by ${n(dVolume)} L.`;
  return { input, hoop, longitudinal, shearPlane, shearMax, strainHoop, strainLong, strainVol, dDiameter, dLength, volume, dVolume, tRequired, safe, thin, steps, answer };
}
