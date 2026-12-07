/**
 * Plane stress and Mohr's circle: principal stresses, maximum in-plane shear and the stresses
 * on an inclined plane. Deterministic, no AI.
 *
 * Conventions: tension is positive. τxy is positive when it acts in the +y direction on the face
 * whose outward normal is +x. θ is measured anticlockwise from the x axis to the normal of the plane.
 */

export interface StressState {
  sx: number;
  sy: number;
  txy: number;
}

export const MOHR_LIMIT = 1e9;

/** At most 3 decimals, no trailing zeros, a real minus sign, never "−0". */
export function fmtStress(v: number): string {
  const r = Math.round(v * 1000) / 1000;
  return String(Object.is(r, -0) ? 0 : r).replace('-', '−');
}
const deg = (rad: number) => (rad * 180) / Math.PI;
const f2 = (v: number) => fmtStress(Math.round(v * 100) / 100);

export function checkStress(s: StressState, theta: number | null): string | null {
  for (const [name, v] of [['σx', s.sx], ['σy', s.sy], ['τxy', s.txy]] as const) if (!Number.isFinite(v) || Math.abs(v) > MOHR_LIMIT) return `${name} must be a number.`;
  if (theta !== null && (!Number.isFinite(theta) || Math.abs(theta) > 360)) return 'The angle must be between −360° and 360°.';
  return null;
}

/** Normal and shear stress on the plane whose normal is at θ degrees from the x axis. */
export function stressOnPlane(s: StressState, thetaDeg: number): { sn: number; tn: number } {
  const t = (2 * thetaDeg * Math.PI) / 180;
  const half = (s.sx - s.sy) / 2;
  return { sn: (s.sx + s.sy) / 2 + half * Math.cos(t) + s.txy * Math.sin(t), tn: -half * Math.sin(t) + s.txy * Math.cos(t) };
}

export interface MohrResult {
  centre: number;
  radius: number;
  s1: number;
  s2: number;
  /** Angle from the x axis to the plane of σ1, in (−90°, 90°]; null when every direction is principal. */
  thetaP1: number | null;
  thetaP2: number | null;
  tauMax: number;
  /** A plane of maximum in-plane shear; the normal stress on it is `centre`. */
  thetaS: number | null;
  /** Largest shear in three dimensions when the third principal stress is zero. */
  tauAbsMax: number;
  plane: { theta: number; sn: number; tn: number } | null;
  steps: string[];
}

export function analyseStress(s: StressState, theta: number | null = null): MohrResult {
  const centre = (s.sx + s.sy) / 2;
  const half = (s.sx - s.sy) / 2;
  const radius = Math.hypot(half, s.txy);
  const s1 = centre + radius;
  const s2 = centre - radius;
  const flat = radius < 1e-12 * Math.max(1, Math.abs(centre));
  const norm = (a: number) => (a > 90 ? a - 180 : a <= -90 ? a + 180 : a);
  const thetaP1 = flat ? null : norm(deg(Math.atan2(s.txy, half)) / 2);
  const thetaP2 = thetaP1 === null ? null : norm(thetaP1 + 90);
  const thetaS = thetaP1 === null ? null : norm(thetaP1 - 45);
  const tauAbsMax = Math.max(Math.abs(s1 - s2), Math.abs(s1), Math.abs(s2)) / 2;
  const steps = [
    `Centre of the circle = (σx + σy) ÷ 2 = (${fmtStress(s.sx)} + ${fmtStress(s.sy)}) ÷ 2 = ${f2(centre)}.`,
    `Radius = √(((σx − σy) ÷ 2)² + τxy²) = √(${f2(half)}² + ${fmtStress(s.txy)}²) = ${f2(radius)}.`,
    `σ1 = centre + radius = ${f2(s1)}; σ2 = centre − radius = ${f2(s2)}.`,
    thetaP1 === null ? 'The circle is a point: the stress is the same on every plane and there is no shear, so every direction is a principal direction.' : `tan 2θp = 2τxy ÷ (σx − σy) = ${fmtStress(2 * s.txy)} ÷ ${fmtStress(s.sx - s.sy)}, so θp = ${f2(thetaP1)}° for σ1 and ${f2(thetaP2!)}° for σ2 (anticlockwise from the x axis).`,
    `Maximum in-plane shear stress = radius = ${f2(radius)}${thetaS === null ? '' : `, on planes at ${f2(thetaS)}° and ${f2(norm(thetaS + 90))}° (45° from the principal planes), where the normal stress is ${f2(centre)}`}.`,
  ];
  if (tauAbsMax > radius + 1e-9) steps.push(`σ1 and σ2 have the same sign, so with the third principal stress zero the largest shear in the material is ${f2(Math.max(Math.abs(s1), Math.abs(s2)))} ÷ 2 = ${f2(tauAbsMax)}, out of the plane.`);
  let plane: MohrResult['plane'] = null;
  if (theta !== null) {
    const p = stressOnPlane(s, theta);
    plane = { theta, ...p };
    steps.push(`On the plane at θ = ${fmtStress(theta)}°: σ = centre + ((σx − σy) ÷ 2) cos 2θ + τxy sin 2θ = ${f2(p.sn)}; τ = −((σx − σy) ÷ 2) sin 2θ + τxy cos 2θ = ${f2(p.tn)}.`);
  }
  return { centre, radius, s1, s2, thetaP1, thetaP2, tauMax: radius, thetaS, tauAbsMax, plane, steps };
}
