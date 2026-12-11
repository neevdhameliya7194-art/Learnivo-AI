/**
 * Buckling of columns: Euler's critical load P = π²EI/Le² with the effective length for four
 * end conditions, the least radius of gyration and slenderness ratio, the limiting slenderness
 * below which Euler's formula does not apply, and the Rankine–Gordon load
 * P = σc·A/(1 + a(Le/k)²) with a safe load from a factor of safety.
 * Length in m, section sizes in mm, E in GPa, crushing stress in MPa, loads in kN.
 * Deterministic, no AI.
 */

export type BucklingEnds = 'pinned' | 'fixedFree' | 'fixedFixed' | 'fixedPinned';
export type BucklingSection = 'solid' | 'hollow' | 'rect';

export const BUCKLING_ENDS: { id: BucklingEnds; name: string; factor: number; factorText: string }[] = [
  { id: 'pinned', name: 'Both ends pinned', factor: 1, factorText: 'Le = L' },
  { id: 'fixedFree', name: 'One end fixed, other free', factor: 2, factorText: 'Le = 2L' },
  { id: 'fixedFixed', name: 'Both ends fixed', factor: 0.5, factorText: 'Le = L/2' },
  { id: 'fixedPinned', name: 'One end fixed, other pinned', factor: Math.SQRT1_2, factorText: 'Le = L/√2' },
];

export interface BucklingInput {
  ends: BucklingEnds;
  section: BucklingSection;
  /** Length, m. */
  length: number;
  /** Solid: diameter. Hollow: outer diameter. Rectangle: width b. All mm. */
  d1: number;
  /** Hollow: inner diameter. Rectangle: depth h. Solid: unused. mm. */
  d2: number;
  /** Young's modulus, GPa. */
  modulus: number;
  /** Crushing stress, MPa. */
  crushing: number;
  /** Rankine constant written as 1/a, e.g. 7500 for mild steel. */
  rankine: number;
  /** Factor of safety. */
  safety: number;
}

export interface BucklingResult {
  input: BucklingInput;
  /** Area mm², least second moment mm⁴, least radius of gyration mm. */
  area: number;
  inertia: number;
  k: number;
  /** Effective length, mm. */
  le: number;
  slenderness: number;
  /** Slenderness at which the Euler stress equals the crushing stress. */
  limit: number;
  /** Euler load, Rankine load, crushing load and safe load, kN. */
  euler: number;
  eulerStress: number;
  rankineLoad: number;
  crushLoad: number;
  safeLoad: number;
  eulerValid: boolean;
  steps: string[];
  answer: string;
}

const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
/** Four significant figures; very large or small values as a power of ten; "−" for negatives. */
export function showBuck(x: number): string {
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

export function parseBuckling(
  ends: BucklingEnds,
  section: BucklingSection,
  t: { length: string; d1: string; d2: string; modulus: string; crushing: string; rankine: string; safety: string },
): { values?: BucklingInput; error?: string } {
  const num = (s: string) => (/^(\d+(\.\d+)?|\.\d+)$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const need = (s: string, what: string, example: string, max: number): number | string => {
    const v = num(s);
    if (Number.isNaN(v) || v <= 0) return `Type ${what} as a positive number, like ${example}.`;
    if (v > max) return `Use ${what} of at most ${max.toLocaleString('en-US')}.`;
    return v;
  };
  const length = need(t.length, 'the length in m', '3', 200);
  if (typeof length === 'string') return { error: length };
  const d1 = need(t.d1, section === 'rect' ? 'the width b in mm' : section === 'hollow' ? 'the outer diameter in mm' : 'the diameter in mm', section === 'rect' ? '60' : '50', 5000);
  if (typeof d1 === 'string') return { error: d1 };
  let d2 = 0;
  if (section !== 'solid') {
    const v = need(t.d2, section === 'rect' ? 'the depth h in mm' : 'the inner diameter in mm', section === 'rect' ? '100' : '40', 5000);
    if (typeof v === 'string') return { error: v };
    if (section === 'hollow' && v >= d1) return { error: `The inner diameter (${showBuck(v)} mm) must be smaller than the outer diameter (${showBuck(d1)} mm).` };
    d2 = v;
  }
  const modulus = need(t.modulus, "Young's modulus E in GPa", '200 for steel', 2000);
  if (typeof modulus === 'string') return { error: modulus };
  const crushing = need(t.crushing, 'the crushing stress in MPa', '320', 10000);
  if (typeof crushing === 'string') return { error: crushing };
  const rankine = need(t.rankine, 'the Rankine constant as 1/a', '7500 for mild steel', 1e6);
  if (typeof rankine === 'string') return { error: rankine };
  const safety = need(t.safety, 'the factor of safety', '3', 100);
  if (typeof safety === 'string') return { error: safety };
  if (safety < 1) return { error: 'The factor of safety must be at least 1.' };
  return { values: { ends, section, length, d1, d2, modulus, crushing, rankine, safety } };
}

export function solveBuckling(input: BucklingInput): BucklingResult {
  const { ends, section, length, d1, d2, modulus, crushing, rankine, safety } = input;
  const n = showBuck;
  const steps: string[] = [];
  let area: number;
  let inertia: number;
  if (section === 'solid') {
    area = (Math.PI * d1 * d1) / 4;
    inertia = (Math.PI * d1 ** 4) / 64;
    steps.push(`Area A = πD²/4 = π × ${n(d1)}²/4 = ${n(area)} mm²; I = πD⁴/64 = ${n(inertia)} mm⁴.`);
  } else if (section === 'hollow') {
    area = (Math.PI * (d1 * d1 - d2 * d2)) / 4;
    inertia = (Math.PI * (d1 ** 4 - d2 ** 4)) / 64;
    steps.push(`Area A = π(D² − d²)/4 = π × (${n(d1)}² − ${n(d2)}²)/4 = ${n(area)} mm²; I = π(D⁴ − d⁴)/64 = ${n(inertia)} mm⁴.`);
  } else {
    area = d1 * d2;
    const ib = (d1 * d2 ** 3) / 12;
    const ih = (d2 * d1 ** 3) / 12;
    inertia = Math.min(ib, ih);
    steps.push(`Area A = bh = ${n(d1)} × ${n(d2)} = ${n(area)} mm². I about each axis: bh³/12 = ${n(ib)} mm⁴ and hb³/12 = ${n(ih)} mm⁴; the column buckles about the weaker axis, so I = ${n(inertia)} mm⁴.`);
  }
  const k = Math.sqrt(inertia / area);
  steps.push(`Least radius of gyration k = √(I/A) = √(${n(inertia)}/${n(area)}) = ${n(k)} mm.`);
  const end = BUCKLING_ENDS.find((e) => e.id === ends)!;
  const le = end.factor * length * 1000;
  steps.push(`${end.name}: ${end.factorText} = ${n(le)} mm.`);
  const slenderness = le / k;
  steps.push(`Slenderness ratio λ = Le/k = ${n(le)}/${n(k)} = ${n(slenderness)}.`);
  const E = modulus * 1000;
  const eulerN = (Math.PI ** 2 * E * inertia) / (le * le);
  const euler = eulerN / 1000;
  const eulerStress = eulerN / area;
  steps.push(`Euler load P = π²EI/Le² = π² × ${n(E)} × ${n(inertia)}/${n(le)}² = ${n(eulerN)} N = ${n(euler)} kN (stress P/A = ${n(eulerStress)} MPa).`);
  const limit = Math.PI * Math.sqrt(E / crushing);
  const eulerValid = slenderness >= limit;
  steps.push(
    eulerValid
      ? `Euler applies when λ ≥ π√(E/σc) = π√(${n(E)}/${n(crushing)}) = ${n(limit)}; here λ = ${n(slenderness)}, so this is a long column.`
      : `Euler applies only when λ ≥ π√(E/σc) = π√(${n(E)}/${n(crushing)}) = ${n(limit)}; here λ = ${n(slenderness)}, so this is a short column and the Euler load (above the crushing load) is not valid.`,
  );
  const crushLoad = (crushing * area) / 1000;
  const a = 1 / rankine;
  const rankineLoad = crushLoad / (1 + a * slenderness * slenderness);
  steps.push(`Crushing load σc·A = ${n(crushing)} × ${n(area)} = ${n(crushLoad * 1000)} N = ${n(crushLoad)} kN.`);
  steps.push(`Rankine load P = σc·A/(1 + a·λ²) = ${n(crushLoad)}/(1 + ${n(slenderness)}²/${n(rankine)}) = ${n(rankineLoad)} kN.`);
  const safeLoad = rankineLoad / safety;
  steps.push(`Safe load = Rankine load ÷ factor of safety = ${n(rankineLoad)}/${n(safety)} = ${n(safeLoad)} kN.`);
  const answer = `Euler ${n(euler)} kN${eulerValid ? '' : ' (not valid: short column)'}, Rankine ${n(rankineLoad)} kN, safe load ${n(safeLoad)} kN.`;
  return { input, area, inertia, k, le, slenderness, limit, euler, eulerStress, rankineLoad, crushLoad, safeLoad, eulerValid, steps, answer };
}

/** Sideways deflection of the first buckling mode at height y (0 = bottom, 1 = top), largest |value| = 1. */
export function bucklingMode(ends: BucklingEnds, y: number): number {
  if (ends === 'pinned') return Math.sin(Math.PI * y);
  if (ends === 'fixedFree') return 1 - Math.cos((Math.PI * y) / 2);
  if (ends === 'fixedFixed') return (1 - Math.cos(2 * Math.PI * y)) / 2;
  // Fixed at the bottom, pinned at the top: tan βL = βL, βL = 4.4934.
  const b = 4.493409457909064;
  const raw = (s: number) => Math.sin(b * s) - b * Math.cos(b * s) - b * s + b;
  // Largest value on [0, 1], found once by sampling.
  let peak = 0;
  for (let i = 0; i <= 400; i++) peak = Math.max(peak, Math.abs(raw(i / 400)));
  return raw(y) / peak;
}
