/**
 * Strain rosettes: three strain gauges glued at known angles give the full plane strain state.
 *   Any direction θ (anticlockwise from gauge a = the x axis):
 *     ε(θ) = (εx + εy)/2 + (εx − εy)/2 · cos 2θ + γxy/2 · sin 2θ
 *   Rectangular rosette (0°, 45°, 90°):  εx = εa, εy = εc, γxy = 2εb − εa − εc
 *   Delta rosette (0°, 60°, 120°):       εx = εa, εy = (2εb + 2εc − εa)/3, γxy = 2(εb − εc)/√3
 *   Principal strains ε1,2 = C ± R with C = (εx + εy)/2, R = √(((εx − εy)/2)² + (γxy/2)²); tan 2θp = γxy/(εx − εy)
 *   Plane stress (free surface): σ1 = E/(1 − ν²)(ε1 + ν ε2), σ2 = E/(1 − ν²)(ε2 + ν ε1), ε3 = −ν/(1 − ν)(ε1 + ε2)
 * Strains are in microstrain (µε = 10⁻⁶). Deterministic, no AI.
 */

export type RosetteKind = 'rect' | 'delta';

export interface RosetteInput {
  kind: RosetteKind;
  /** Gauge readings in microstrain. */
  ea: number;
  eb: number;
  ec: number;
  /** Young's modulus, GPa, and Poisson's ratio. */
  e: number;
  nu: number;
}

export interface RosetteGauge {
  name: 'a' | 'b' | 'c';
  angle: number;
  strain: number;
  /** Half the shear strain on this direction, µε: the gauge's point on Mohr's circle is (strain, halfShear). */
  halfShear: number;
}

export interface RosetteResult {
  input: RosetteInput;
  ex: number;
  ey: number;
  gxy: number;
  centre: number;
  radius: number;
  e1: number;
  e2: number;
  /** Angle from gauge a to the ε1 direction, degrees in (−90, 90]; null when every direction is principal. */
  thetaP: number | null;
  /** Largest in-plane shear strain, µε. */
  gmax: number;
  /** Out-of-plane strain, µε. */
  e3: number;
  /** Principal stresses and the largest in-plane shear stress, MPa. */
  s1: number;
  s2: number;
  tmax: number;
  gauges: RosetteGauge[];
  lines: string[];
  answer: string;
}

export const ROSETTE_ANGLES: Record<RosetteKind, [number, number, number]> = { rect: [0, 45, 90], delta: [0, 60, 120] };

const s4 = (x: number) => (Math.abs(x) < 5e-9 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showRosette = s4;
/** A negative number in brackets, so that − − and −x² never appear. */
const b4 = (x: number) => (s4(x).startsWith('−') ? `(${s4(x)})` : s4(x));

function num(text: string, what: string, lo: number, hi: number): { value?: number; error?: string } {
  const t = text.trim().replace(/[−–]/g, '-');
  const v = Number(t);
  if (!t || !Number.isFinite(v)) return { error: `Enter ${what} as a number.` };
  if (v < lo || v > hi) return { error: `Keep ${what} between ${s4(lo)} and ${s4(hi)}.` };
  return { value: v };
}

export function parseRosette(kind: RosetteKind, ea: string, eb: string, ec: string, e: string, nu: string): { values?: RosetteInput; error?: string } {
  const out: number[] = [];
  for (const [text, name] of [[ea, 'a'], [eb, 'b'], [ec, 'c']] as const) {
    const g = num(text, `gauge ${name} (µε)`, -20000, 20000);
    if (g.error) return { error: g.error };
    out.push(g.value!);
  }
  const m = num(e, "Young's modulus E (GPa)", 1, 1000);
  if (m.error) return { error: m.error };
  const p = num(nu, "Poisson's ratio ν", 0, 0.49);
  if (p.error) return { error: p.error };
  return { values: { kind, ea: out[0]!, eb: out[1]!, ec: out[2]!, e: m.value!, nu: p.value! } };
}

/** Normal strain along θ degrees and half the shear strain there, from εx, εy, γxy. */
export function rosetteStrain(ex: number, ey: number, gxy: number, thetaDeg: number): { strain: number; halfShear: number } {
  const t = (2 * thetaDeg * Math.PI) / 180;
  const half = (ex - ey) / 2;
  return { strain: (ex + ey) / 2 + half * Math.cos(t) + (gxy / 2) * Math.sin(t), halfShear: -half * Math.sin(t) + (gxy / 2) * Math.cos(t) };
}

export function solveRosette(input: RosetteInput): RosetteResult {
  const { kind, ea, eb, ec, e, nu } = input;
  const ex = ea;
  const ey = kind === 'rect' ? ec : (2 * eb + 2 * ec - ea) / 3;
  const gxy = kind === 'rect' ? 2 * eb - ea - ec : (2 * (eb - ec)) / Math.sqrt(3);
  const centre = (ex + ey) / 2;
  const half = (ex - ey) / 2;
  const radius = Math.hypot(half, gxy / 2);
  const e1 = centre + radius;
  const e2 = centre - radius;
  const flat = radius < 1e-9 * Math.max(1, Math.abs(centre));
  const norm = (a: number) => (a > 90 ? a - 180 : a <= -90 ? a + 180 : a);
  const thetaP = flat ? null : norm((Math.atan2(gxy, ex - ey) * 90) / Math.PI);
  const gmax = 2 * radius;
  const e3 = (-nu / (1 - nu)) * (e1 + e2);
  // E in GPa times strain in µε gives kPa; divide by 1000 for MPa.
  const k = e / 1000 / (1 - nu * nu);
  const s1 = k * (e1 + nu * e2);
  const s2 = k * (e2 + nu * e1);
  const tmax = (s1 - s2) / 2;
  const angles = ROSETTE_ANGLES[kind];
  const gauges: RosetteGauge[] = (['a', 'b', 'c'] as const).map((name, i) => ({ name, angle: angles[i]!, ...rosetteStrain(ex, ey, gxy, angles[i]!) }));
  const lines: string[] = [];
  if (kind === 'rect') {
    lines.push(`Rectangular rosette (0°, 45°, 90°): εx = εa = ${s4(ex)} µε, εy = εc = ${s4(ey)} µε`);
    lines.push(`γxy = 2εb − εa − εc = 2 × ${b4(eb)} − ${b4(ea)} − ${b4(ec)} = ${s4(gxy)} µε`);
  } else {
    lines.push(`Delta rosette (0°, 60°, 120°): εx = εa = ${s4(ex)} µε, εy = (2εb + 2εc − εa)/3 = (2 × ${b4(eb)} + 2 × ${b4(ec)} − ${b4(ea)})/3 = ${s4(ey)} µε`);
    lines.push(`γxy = 2(εb − εc)/√3 = 2 × (${s4(eb)} − ${b4(ec)})/√3 = ${s4(gxy)} µε`);
  }
  lines.push(`Centre C = (εx + εy)/2 = ${s4(centre)} µε; radius R = √(((εx − εy)/2)² + (γxy/2)²) = √(${b4(half)}² + ${b4(gxy / 2)}²) = ${s4(radius)} µε`);
  lines.push(`ε1 = C + R = ${s4(e1)} µε, ε2 = C − R = ${s4(e2)} µε; largest in-plane shear strain γmax = 2R = ${s4(gmax)} µε`);
  lines.push(
    thetaP === null
      ? 'R = 0: the strain is the same in every direction, so every direction is principal'
      : `tan 2θp = γxy/(εx − εy) = ${s4(gxy)}/${b4(ex - ey)}, so ε1 acts at θp = ${s4(thetaP)}° from gauge a (anticlockwise) and ε2 at ${s4(norm(thetaP + 90))}°`,
  );
  lines.push(`Plane stress: σ1 = E/(1 − ν²)(ε1 + νε2) = ${s4(e)} GPa / ${s4(1 - nu * nu)} × (${s4(e1)} + ${s4(nu)} × ${b4(e2)}) µε = ${s4(s1)} MPa`);
  lines.push(`σ2 = E/(1 − ν²)(ε2 + νε1) = ${s4(s2)} MPa; τmax in plane = (σ1 − σ2)/2 = ${s4(tmax)} MPa`);
  lines.push(`Through the thickness, with σ3 = 0: ε3 = −ν/(1 − ν)(ε1 + ε2) = ${s4(e3)} µε`);
  const where = thetaP === null ? 'in every direction' : `at ${s4(thetaP)}° from gauge a`;
  const answer = `ε1 = ${s4(e1)} µε ${where} and ε2 = ${s4(e2)} µε, so σ1 = ${s4(s1)} MPa and σ2 = ${s4(s2)} MPa.`;
  return { input, ex, ey, gxy, centre, radius, e1, e2, thetaP, gmax, e3, s1, s2, tmax, gauges, lines, answer };
}
