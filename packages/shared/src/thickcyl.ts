/**
 * Thick cylinders by Lamé's equations. With internal pressure pi on radius ri and external pressure
 * po on radius ro, the radial and hoop stresses at radius r are
 *   σr = A − B/r²,  σθ = A + B/r²,
 *   A = (pi·ri² − po·ro²)/(ro² − ri²),  B = (pi − po)·ri²·ro²/(ro² − ri²),
 * tension positive. Closed ends carry a uniform longitudinal stress σl = A. The largest shear is
 * (σθ − σr)/2 = B/r², largest at the bore. For internal pressure alone the outer radius that keeps
 * the bore hoop stress at σ is ro = ri·√((σ + p)/(σ − p)). MPa (N/mm²) and mm. Deterministic, no AI.
 */

export const THICKCYL_LIMITS = { maxRadius: 10000, maxPressure: 2000 } as const;

export interface ThickInput {
  ri: number;
  ro: number;
  pi: number;
  po: number;
  /** Allowable hoop stress, MPa, or null when not given. */
  allowable: number | null;
}

export interface ThickPoint {
  r: number;
  radial: number;
  hoop: number;
}

export interface ThickResult {
  input: ThickInput;
  A: number;
  B: number;
  hoopInner: number;
  hoopOuter: number;
  radialInner: number;
  radialOuter: number;
  longitudinal: number;
  shearMax: number;
  /** The thin-cylinder estimate (pi − po)·ri/t. */
  thin: number;
  /** Radii from ri to ro with both stresses, for the table. */
  table: ThickPoint[];
  /** Outer radius needed for the allowable stress (internal pressure only), or null. */
  roNeeded: number | null;
  /** Whether the bore hoop stress is within the allowable stress (null when none is given). */
  safe: boolean | null;
  steps: string[];
  answer: string;
}

/** Four significant figures with "−" for negatives. */
export function showThick(x: number): string {
  if (Math.abs(x) < 5e-12) return '0';
  const v = Number(x.toPrecision(4));
  return v < 0 ? `−${Math.abs(v)}` : String(v);
}

export interface ThickFields {
  ri: string;
  ro: string;
  pi: string;
  po: string;
  allowable: string;
}

const num = (s: string) => (/^(\d+(\.\d+)?|\.\d+)$/.test(s.trim()) ? Number(s.trim()) : NaN);

export function parseThickCyl(f: ThickFields): { values?: ThickInput; error?: string } {
  const { maxRadius, maxPressure } = THICKCYL_LIMITS;
  const ri = num(f.ri);
  if (Number.isNaN(ri) || ri <= 0) return { error: 'Type the inner radius in mm as a positive number, like 200.' };
  const ro = num(f.ro);
  if (Number.isNaN(ro) || ro <= 0) return { error: 'Type the outer radius in mm as a positive number, like 300.' };
  if (ri > maxRadius || ro > maxRadius) return { error: `Use radii of at most ${maxRadius.toLocaleString('en-US')} mm.` };
  if (ro <= ri) return { error: 'The outer radius must be bigger than the inner radius.' };
  const pi = num(f.pi);
  if (Number.isNaN(pi)) return { error: 'Type the internal pressure in MPa as a number, 0 or more, like 8.' };
  const po = num(f.po);
  if (Number.isNaN(po)) return { error: 'Type the external pressure in MPa as a number, 0 or more, like 0.' };
  if (pi > maxPressure || po > maxPressure) return { error: `Use pressures of at most ${maxPressure} MPa.` };
  if (pi === 0 && po === 0) return { error: 'Give an internal or an external pressure above 0.' };
  let allowable: number | null = null;
  if (f.allowable.trim()) {
    const a = num(f.allowable);
    if (Number.isNaN(a) || a <= 0) return { error: 'Type the allowable stress in MPa as a positive number, like 80, or leave it empty.' };
    allowable = a;
  }
  return { values: { ri, ro, pi, po, allowable } };
}

export function solveThickCyl(input: ThickInput): ThickResult {
  const { ri, ro, pi, po, allowable } = input;
  const n = showThick;
  const d = ro * ro - ri * ri;
  const A = (pi * ri * ri - po * ro * ro) / d;
  const B = ((pi - po) * ri * ri * ro * ro) / d;
  const radial = (r: number) => A - B / (r * r);
  const hoop = (r: number) => A + B / (r * r);
  const hoopInner = hoop(ri);
  const hoopOuter = hoop(ro);
  const radialInner = radial(ri);
  const radialOuter = radial(ro);
  const shearMax = Math.abs(B) / (ri * ri);
  const t = ro - ri;
  const thin = ((pi - po) * ri) / t;
  const table: ThickPoint[] = Array.from({ length: 6 }, (_, k) => {
    const r = ri + (t * k) / 5;
    return { r, radial: radial(r), hoop: hoop(r) };
  });
  const steps: string[] = [];
  steps.push(`ro² − ri² = ${n(ro)}² − ${n(ri)}² = ${n(d)} mm².`);
  steps.push(`A = (pi·ri² − po·ro²)/(ro² − ri²) = (${n(pi)} × ${n(ri * ri)} − ${n(po)} × ${n(ro * ro)})/${n(d)} = ${n(A)} MPa.`);
  steps.push(`B = (pi − po)·ri²·ro²/(ro² − ri²) = ${n(pi - po)} × ${n(ri * ri)} × ${n(ro * ro)}/${n(d)} = ${n(B)} N (MPa·mm²).`);
  steps.push(`Bore (r = ${n(ri)}): σr = A − B/ri² = ${n(radialInner)} MPa (= −pi), σθ = A + B/ri² = ${n(hoopInner)} MPa.`);
  steps.push(`Outside (r = ${n(ro)}): σr = ${n(radialOuter)} MPa (= −po), σθ = A + B/ro² = ${n(hoopOuter)} MPa.`);
  steps.push(`Closed ends: longitudinal stress σl = A = ${n(A)} MPa. Largest shear (σθ − σr)/2 = B/ri² = ${n(shearMax)} MPa, at the bore.`);
  steps.push(`The thin-cylinder formula (pi − po)·ri/t = ${n(pi - po)} × ${n(ri)}/${n(t)} = ${n(thin)} MPa ${Math.abs(thin) < Math.abs(hoopInner) ? 'underestimates' : 'differs from'} the bore hoop stress by ${n(Math.abs(hoopInner - thin))} MPa.`);
  let roNeeded: number | null = null;
  let safe: boolean | null = null;
  if (allowable !== null) {
    safe = Math.abs(hoopInner) <= allowable;
    steps.push(`|σθ| at the bore is ${n(Math.abs(hoopInner))} MPa, ${safe ? 'within' : 'over'} the ${n(allowable)} MPa allowed.`);
    if (po === 0) {
      if (allowable > pi) {
        roNeeded = ri * Math.sqrt((allowable + pi) / (allowable - pi));
        steps.push(`Outer radius for σθ = ${n(allowable)} MPa at the bore: ro = ri·√((σ + p)/(σ − p)) = ${n(ri)} × √(${n(allowable + pi)}/${n(allowable - pi)}) = ${n(roNeeded)} mm, a wall of ${n(roNeeded - ri)} mm.`);
      } else {
        steps.push(`No wall is thick enough: the bore hoop stress is always more than p = ${n(pi)} MPa, which is not below the ${n(allowable)} MPa allowed.`);
      }
    } else {
      steps.push('The least wall formula here is for internal pressure alone, so it is not used when there is external pressure.');
    }
  }
  const answer = `Hoop stress ${n(hoopInner)} MPa at the bore and ${n(hoopOuter)} MPa outside; the thin-cylinder formula gives ${n(thin)} MPa.`;
  return { input, A, B, hoopInner, hoopOuter, radialInner, radialOuter, longitudinal: A, shearMax, thin, table, roNeeded, safe, steps, answer };
}
