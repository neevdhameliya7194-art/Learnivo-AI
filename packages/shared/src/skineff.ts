/**
 * Skin effect in a long round wire: skin depth, the exact AC resistance and current density from
 * Bessel functions of a complex argument, and the thin-tube estimate. Deterministic, no AI.
 */

export interface SkineffInput {
  /** Resistivity in nΩ·m. */
  rho: number;
  /** Relative permeability. */
  mu: number;
  /** Wire diameter in mm. */
  dia: number;
  /** Frequency in kHz. */
  khz: number;
}

export interface SkineffResult {
  input: SkineffInput;
  /** Skin depth in mm. */
  depth: number;
  /** Resistance in mΩ for each metre. */
  rdc: number;
  rac: number;
  ratio: number;
  /** Ratio if all the current ran evenly in a tube one skin depth thick. */
  tube: number;
  /** Current density at the centre as a part of that at the surface. */
  centre: number;
  /** |J(r)| ÷ |J(surface)| at 41 points from the centre outwards. */
  profile: number[];
  answer: string;
}

export type SkineffFields = Record<keyof SkineffInput, string>;

export const SKINEFF_EXAMPLES: { label: string; fields: SkineffFields }[] = [
  { label: 'Copper, 100 kHz', fields: { rho: '17.2', mu: '1', dia: '1', khz: '100' } },
  { label: 'Thick bar, 50 Hz', fields: { rho: '17.2', mu: '1', dia: '40', khz: '0.05' } },
  { label: 'Thin wire, 50 Hz', fields: { rho: '17.2', mu: '1', dia: '2', khz: '0.05' } },
  { label: 'Steel wire, 50 Hz', fields: { rho: '150', mu: '500', dia: '4', khz: '0.05' } },
];

export function fmtSkineff(v: number): string {
  if (v !== 0 && v < 1e-4) return 'almost 0';
  return String(Number(v.toPrecision(4)));
}

export function parseSkineff(t: SkineffFields): { values?: SkineffInput; error?: string } {
  const n = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const v: SkineffInput = { rho: n(t.rho), mu: n(t.mu), dia: n(t.dia), khz: n(t.khz) };
  if (!(v.rho >= 1 && v.rho <= 10000)) return { error: 'The resistivity is from 1 to 10000 nΩ·m (copper 17.2).' };
  if (!(v.mu >= 1 && v.mu <= 10000)) return { error: 'The relative permeability is from 1 to 10000 (copper 1).' };
  if (!(v.dia >= 0.01 && v.dia <= 200)) return { error: 'The diameter is from 0.01 to 200 mm.' };
  if (!(v.khz >= 0.001 && v.khz <= 1e6)) return { error: 'The frequency is from 0.001 to 1000000 kHz.' };
  return { values: v };
}

/** Skin depth in mm from nΩ·m, µr and kHz. */
export function skinDepth(rho: number, mu: number, khz: number): number {
  return 1000 * Math.sqrt((rho * 1e-9) / (Math.PI * khz * 1000 * mu * 4e-7 * Math.PI));
}

/** The two power series behind J0 and J1 at x = r ÷ δ, where (kr)² = −2j·x². */
function series(x: number): { j0: [number, number]; j1: [number, number] } {
  // Each term is the one before times (j·x² ÷ 2) ÷ (n·(n + order)).
  const sum = (order: number): [number, number] => {
    let [re, im, a, b] = [1, 0, 1, 0];
    for (let n = 1; n < 400; n++) {
      const q = (x * x) / 2 / (n * (n + order));
      [a, b] = [-b * q, a * q];
      re += a;
      im += b;
      if (Math.abs(a) + Math.abs(b) < 1e-17 * (Math.abs(re) + Math.abs(im))) break;
    }
    return [re, im];
  };
  return { j0: sum(0), j1: sum(1) };
}

const SERIES_LIMIT = 25;

/** AC ÷ DC resistance of a round wire with radius ÷ skin depth = x. */
export function skinRatio(x: number): number {
  if (x > SERIES_LIMIT) return x / 2 + 1 / 4 + 3 / (32 * x);
  const { j0, j1 } = series(x);
  // Z ÷ Rdc = (ka ÷ 2)·J0 ÷ J1, and J1 is (ka ÷ 2) times its series.
  return (j0[0] * j1[0] + j0[1] * j1[1]) / (j1[0] ** 2 + j1[1] ** 2);
}

/** Current density at a part p of the radius, against that at the surface. */
export function skinDensity(x: number, p: number): number {
  if (x > SERIES_LIMIT) return p === 0 ? Math.sqrt(2 * Math.PI * Math.SQRT2 * x) * Math.exp(-x) : Math.min(1, Math.exp(-x * (1 - p)) / Math.sqrt(p));
  return Math.hypot(...series(x * p).j0) / Math.hypot(...series(x).j0);
}

export function solveSkineff(input: SkineffInput): SkineffResult {
  const { rho, mu, dia, khz } = input;
  const depth = skinDepth(rho, mu, khz);
  const a = dia / 2;
  const x = a / depth;
  const rdc = (rho * 1e-9 * 1000) / (Math.PI * (a / 1000) ** 2);
  const ratio = skinRatio(x);
  const f = fmtSkineff;
  return {
    input,
    depth,
    rdc,
    rac: rdc * ratio,
    ratio,
    tube: depth >= a ? 1 : a ** 2 / (a ** 2 - (a - depth) ** 2),
    centre: skinDensity(x, 0),
    profile: Array.from({ length: 41 }, (_, i) => skinDensity(x, i / 40)),
    answer: ratio < 1.01 ? `The skin depth is ${f(depth)} mm. The wire is thin beside it, so the AC resistance is less than 1% above the DC value.` : `The skin depth is ${f(depth)} mm. The AC resistance is ${f(ratio)} times the DC resistance.`,
  };
}
