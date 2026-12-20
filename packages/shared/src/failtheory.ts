/**
 * Theories of failure for a ductile material under plane stress (σ3 = 0), with the same yield
 * strength Sy in tension and compression. Each theory turns the principal stresses into an
 * equivalent stress σe; failure is predicted when σe reaches Sy, so the factor of safety is Sy/σe.
 *   Rankine (maximum principal stress):   σe = max(|σ1|, |σ2|)
 *   Tresca / Guest (maximum shear stress): σe = max(|σ1|, |σ2|, |σ1 − σ2|) = σmax − σmin
 *   St Venant (maximum principal strain):  σe = max(|σ1 − νσ2|, |σ2 − νσ1|, ν|σ1 + σ2|)
 *   Haigh (maximum strain energy):         σe = √(σ1² + σ2² − 2νσ1σ2)
 *   von Mises / Hencky (distortion energy): σe = √(σ1² − σ1σ2 + σ2²)
 * Every σe grows in proportion to the load, so a solid shaft under bending moment M and torque T
 * (σ = 32M/πd³, τ = 16T/πd³) needs d = ∛(n·σe(d = 1)/Sy) by each theory. Deterministic, no AI.
 */

export const FAILTHEORY_LIMITS = { maxStress: 5000, maxSy: 5000, maxMoment: 1e6 } as const;

export type FailTheoryId = 'rankine' | 'tresca' | 'venant' | 'haigh' | 'mises';
export type FailTheoryMode = 'stress' | 'shaft';

export const FAILTHEORY_NAMES: Record<FailTheoryId, { name: string; long: string }> = {
  rankine: { name: 'Rankine', long: 'maximum principal stress' },
  tresca: { name: 'Tresca', long: 'maximum shear stress' },
  venant: { name: 'St Venant', long: 'maximum principal strain' },
  haigh: { name: 'Haigh', long: 'maximum strain energy' },
  mises: { name: 'von Mises', long: 'distortion energy' },
};

export const FAILTHEORY_IDS: FailTheoryId[] = ['rankine', 'tresca', 'venant', 'haigh', 'mises'];

export type FailTheoryInput =
  | { mode: 'stress'; sx: number; sy: number; txy: number; yieldStrength: number; nu: number; n: number }
  | { mode: 'shaft'; moment: number; torque: number; yieldStrength: number; nu: number; n: number };

export interface FailTheoryRow {
  id: FailTheoryId;
  /** Equivalent stress, MPa (stress mode) or MPa at d = 1 mm (shaft mode, not shown). */
  sigmaE: number;
  /** Factor of safety Sy/σe (stress mode). */
  fos: number;
  /** Least shaft diameter, mm (shaft mode). */
  diameter: number | null;
  safe: boolean;
}

export interface FailTheoryResult {
  input: FailTheoryInput;
  /** Principal stresses in MPa (for the shaft, at the diameter the von Mises theory gives). */
  s1: number;
  s2: number;
  rows: FailTheoryRow[];
  /** The theory with the smallest factor of safety (stress) or the largest diameter (shaft). */
  strictest: FailTheoryId;
  answer: string;
}

export const FAILTHEORY_EXAMPLES = [
  { label: 'Tension and shear', mode: 'stress', a: '80', b: '0', c: '60', sy: '250', nu: '0.3', n: '1.5' },
  { label: 'Pure shear', mode: 'stress', a: '0', b: '0', c: '100', sy: '300', nu: '0.3', n: '2' },
  { label: 'Equal biaxial', mode: 'stress', a: '120', b: '120', c: '0', sy: '250', nu: '0.25', n: '1.5' },
  { label: 'Shaft: bending and torque', mode: 'shaft', a: '1200', b: '900', c: '', sy: '350', nu: '0.3', n: '2' },
] as const;

export const showFail = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));

const num = (text: string) => Number(text.trim().replace('−', '-'));

export function parseFailTheory(mode: FailTheoryMode, aText: string, bText: string, cText: string, syText: string, nuText: string, nText: string): { values?: FailTheoryInput; error?: string } {
  const sy = num(syText);
  if (!syText.trim() || !Number.isFinite(sy) || sy <= 0 || sy > FAILTHEORY_LIMITS.maxSy) return { error: `The yield strength Sy is a number of MPa above 0 and up to ${FAILTHEORY_LIMITS.maxSy}.` };
  const nu = num(nuText);
  if (!nuText.trim() || !Number.isFinite(nu) || nu < 0 || nu > 0.5) return { error: "Poisson's ratio ν is between 0 and 0.5 (about 0.3 for steel)." };
  const n = num(nText);
  if (!nText.trim() || !Number.isFinite(n) || n < 1 || n > 10) return { error: 'The required factor of safety n is between 1 and 10.' };
  if (mode === 'stress') {
    const vals: number[] = [];
    for (const [t, name] of [
      [aText, 'σx'],
      [bText, 'σy'],
      [cText, 'τxy'],
    ] as const) {
      const v = num(t || '0');
      if (!Number.isFinite(v) || Math.abs(v) > FAILTHEORY_LIMITS.maxStress) return { error: `${name} is a number of MPa between −${FAILTHEORY_LIMITS.maxStress} and ${FAILTHEORY_LIMITS.maxStress}.` };
      vals.push(v);
    }
    if (vals.every((v) => v === 0)) return { error: 'All three stresses are zero, so there is nothing to check.' };
    return { values: { mode, sx: vals[0]!, sy: vals[1]!, txy: vals[2]!, yieldStrength: sy, nu, n } };
  }
  const m = num(aText || '0');
  const t = num(bText || '0');
  if (!Number.isFinite(m) || m < 0 || m > FAILTHEORY_LIMITS.maxMoment) return { error: `The bending moment M is a number of N·m from 0 to ${FAILTHEORY_LIMITS.maxMoment}.` };
  if (!Number.isFinite(t) || t < 0 || t > FAILTHEORY_LIMITS.maxMoment) return { error: `The torque T is a number of N·m from 0 to ${FAILTHEORY_LIMITS.maxMoment}.` };
  if (m === 0 && t === 0) return { error: 'M and T are both zero, so the shaft carries no load.' };
  return { values: { mode, moment: m, torque: t, yieldStrength: sy, nu, n } };
}

/** Principal stresses of a plane stress state, σ1 ≥ σ2. */
export function failPrincipal(sx: number, sy: number, txy: number): [number, number] {
  const c = (sx + sy) / 2;
  const r = Math.hypot((sx - sy) / 2, txy);
  return [c + r, c - r];
}

/** Equivalent stress by one theory, for principal stresses σ1, σ2 (σ3 = 0). */
export function failEquivalent(id: FailTheoryId, s1: number, s2: number, nu: number): number {
  switch (id) {
    case 'rankine':
      return Math.max(Math.abs(s1), Math.abs(s2));
    case 'tresca':
      return Math.max(Math.abs(s1), Math.abs(s2), Math.abs(s1 - s2));
    case 'venant':
      return Math.max(Math.abs(s1 - nu * s2), Math.abs(s2 - nu * s1), nu * Math.abs(s1 + s2));
    case 'haigh':
      return Math.sqrt(Math.max(0, s1 * s1 + s2 * s2 - 2 * nu * s1 * s2));
    default:
      return Math.sqrt(Math.max(0, s1 * s1 - s1 * s2 + s2 * s2));
  }
}

/** Points of one theory's envelope in the (σ1/Sy, σ2/Sy) plane, by rays from the origin. */
export function failEnvelope(id: FailTheoryId, nu: number, count = 180): [number, number][] {
  const pts: [number, number][] = [];
  for (let i = 0; i < count; i++) {
    const a = (2 * Math.PI * i) / count;
    const u = Math.cos(a);
    const v = Math.sin(a);
    const e = failEquivalent(id, u, v, nu);
    pts.push([u / e, v / e]);
  }
  return pts;
}

export function solveFailTheory(input: FailTheoryInput): FailTheoryResult {
  const { yieldStrength: Sy, nu, n } = input;
  if (input.mode === 'stress') {
    const [s1, s2] = failPrincipal(input.sx, input.sy, input.txy);
    const rows = FAILTHEORY_IDS.map((id) => {
      const sigmaE = failEquivalent(id, s1, s2, nu);
      const fos = Sy / sigmaE;
      return { id, sigmaE, fos, diameter: null, safe: fos >= n - 1e-12 };
    });
    const strict = rows.reduce((a, b) => (b.fos < a.fos - 1e-12 ? b : a));
    const vm = rows.find((r) => r.id === 'mises')!;
    const tr = rows.find((r) => r.id === 'tresca')!;
    const unsafe = rows.filter((r) => !r.safe);
    const verdict = !unsafe.length ? `meets the required ${showFail(n)} by every theory` : unsafe.length === rows.length ? `fails the required ${showFail(n)} by every theory` : `fails the required ${showFail(n)} by ${unsafe.map((r) => FAILTHEORY_NAMES[r.id].name).join(', ').replace(/, ([^,]*)$/, ' and $1')}`;
    const answer = `σ1 = ${showFail(s1)} MPa, σ2 = ${showFail(s2)} MPa (σ3 = 0). Factor of safety ${showFail(vm.fos)} by von Mises and ${showFail(tr.fos)} by Tresca; the smallest of the five is ${showFail(strict.fos)} (${FAILTHEORY_NAMES[strict.id].name}), so the part ${verdict}.`;
    return { input, s1, s2, rows, strictest: strict.id, answer };
  }
  // Shaft: stresses at d = 1 mm, then scale. M and T in N·m, so ×1000 for N·mm.
  const sx1 = (32 * input.moment * 1000) / Math.PI;
  const t1 = (16 * input.torque * 1000) / Math.PI;
  const [p1, p2] = failPrincipal(sx1, 0, t1);
  const rows = FAILTHEORY_IDS.map((id) => {
    const e1 = failEquivalent(id, p1, p2, nu);
    const d = Math.cbrt((n * e1) / Sy);
    return { id, sigmaE: e1 / d ** 3, fos: n, diameter: d, safe: true };
  });
  const strict = rows.reduce((a, b) => (b.diameter! > a.diameter! + 1e-12 ? b : a));
  const vm = rows.find((r) => r.id === 'mises')!;
  const tr = rows.find((r) => r.id === 'tresca')!;
  const d3 = vm.diameter! ** 3;
  const answer = `Least shaft diameter for n = ${showFail(n)}: ${showFail(vm.diameter!)} mm by von Mises and ${showFail(tr.diameter!)} mm by Tresca; the largest of the five is ${showFail(strict.diameter!)} mm (${FAILTHEORY_NAMES[strict.id].name}).`;
  return { input, s1: p1 / d3, s2: p2 / d3, rows, strictest: strict.id, answer };
}
