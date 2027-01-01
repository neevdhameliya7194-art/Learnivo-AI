/**
 * Shear stress across the depth of a beam section: τ = VQ/(Ib) for a rectangle, a solid circle, a
 * symmetric I-section and a T-section (flange on top). Q is the first moment, about the neutral
 * axis, of the area above the level; b is the width at the level. V in kN, lengths in mm,
 * stresses in N/mm² (MPa). Deterministic, no AI.
 */

export type ShearSecKind = 'rect' | 'circle' | 'i' | 't';

export interface ShearSecInput {
  kind: ShearSecKind;
  /** Shear force, kN. */
  v: number;
  /** Overall depth, or the diameter of a circle. */
  d: number;
  /** Overall (flange) width; unused for a circle. */
  b: number;
  /** Flange and web thickness; unused for a rectangle or circle. */
  tf: number;
  tw: number;
  /** Level at which the stress is wanted, measured down from the top. */
  y: number;
}

export interface ShearSecPoint {
  y: number;
  width: number;
  q: number;
  tau: number;
}

export interface ShearSecResult {
  input: ShearSecInput;
  area: number;
  /** Depth of the neutral axis below the top. */
  na: number;
  inertia: number;
  max: ShearSecPoint;
  at: ShearSecPoint;
  mean: number;
  /** Stress just inside the flange and just inside the web at each junction. */
  junctions: { y: number; flange: number; web: number }[];
  /** Share of V carried by the web, 0 to 1 (I and T only). */
  webShare?: number;
  profile: { y: number; tau: number }[];
  steps: string[];
  answer: string;
}

export function shearSecShow(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  const s = Number(v.toPrecision(4));
  if (Math.abs(s) >= 1e6) {
    const e = Math.floor(Math.log10(Math.abs(s)));
    const sup = [...String(e)].map((x) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(x)]).join('');
    return `${Number((s / 10 ** e).toPrecision(4))} × 10${sup}`.replace('-', '−');
  }
  return String(s).replace('-', '−');
}

interface Strip {
  top: number;
  bottom: number;
  width: number;
}

/** The rectangles that make up the section, from the top down (not used for a circle). */
export function shearSecStrips(p: ShearSecInput): Strip[] {
  if (p.kind === 'i')
    return [
      { top: 0, bottom: p.tf, width: p.b },
      { top: p.tf, bottom: p.d - p.tf, width: p.tw },
      { top: p.d - p.tf, bottom: p.d, width: p.b },
    ];
  if (p.kind === 't')
    return [
      { top: 0, bottom: p.tf, width: p.b },
      { top: p.tf, bottom: p.d, width: p.tw },
    ];
  return [{ top: 0, bottom: p.d, width: p.b }];
}

export function parseShearSec(kind: ShearSecKind, t: Record<'v' | 'd' | 'b' | 'tf' | 'tw' | 'y', string>): { values?: ShearSecInput; error?: string } {
  const num = (s: string) => (/^\d+(\.\d+)?$/.test(s.trim()) ? Number(s) : NaN);
  const v = num(t.v);
  if (!(v >= 0.01 && v <= 10000)) return { error: 'The shear force must be a number from 0.01 to 10000 kN.' };
  const d = num(t.d);
  const size = (x: number) => x >= 1 && x <= 5000;
  if (!size(d)) return { error: `The ${kind === 'circle' ? 'diameter' : 'depth'} must be from 1 to 5000 mm.` };
  let [b, tf, tw] = [0, 0, 0];
  if (kind !== 'circle') {
    b = num(t.b);
    if (!size(b)) return { error: 'The width must be from 1 to 5000 mm.' };
  }
  if (kind === 'i' || kind === 't') {
    tf = num(t.tf);
    tw = num(t.tw);
    if (!size(tf) || !size(tw)) return { error: 'Flange and web thickness must be from 1 to 5000 mm.' };
    if (tw >= b) return { error: 'The web must be thinner than the flange is wide.' };
    if ((kind === 'i' ? 2 : 1) * tf >= d) return { error: 'The flanges leave no room for a web: make the section deeper or the flange thinner.' };
  }
  const y = num(t.y);
  if (!(y >= 0 && y <= d)) return { error: `The level must be from 0 (top) to ${d} mm (bottom).` };
  return { values: { kind, v, d, b, tf, tw, y } };
}

export function solveShearSec(input: ShearSecInput): ShearSecResult {
  const { kind, d, y } = input;
  const s = shearSecShow;
  const V = input.v * 1000;
  const strips = shearSecStrips(input);
  const R = d / 2;
  const circle = kind === 'circle';
  const area = circle ? Math.PI * R * R : strips.reduce((a, k) => a + k.width * (k.bottom - k.top), 0);
  const na = circle ? R : strips.reduce((a, k) => a + (k.width * (k.bottom - k.top) * (k.top + k.bottom)) / 2, 0) / area;
  const inertia = circle ? (Math.PI * d ** 4) / 64 : strips.reduce((a, k) => a + (k.width * ((k.bottom - na) ** 3 - (k.top - na) ** 3)) / 3, 0);

  // First moment about the neutral axis of the area above the level.
  const qAt = (at: number) => {
    if (circle) return (2 / 3) * Math.max(0, R * R - (at - R) ** 2) ** 1.5;
    return strips.reduce((a, k) => {
      const lo = Math.min(at, k.bottom);
      return lo > k.top ? a + k.width * (lo - k.top) * (na - (k.top + lo) / 2) : a;
    }, 0);
  };
  const point = (at: number, width: number): ShearSecPoint => {
    const q = at <= 0 || at >= d ? 0 : qAt(at);
    return { y: at, width, q, tau: q === 0 ? 0 : (V * q) / (inertia * width) };
  };
  // At a junction the narrower side has the larger stress, so that is the one reported.
  const widthAt = (at: number) => (circle ? 2 * Math.sqrt(Math.max(0, R * R - (at - R) ** 2)) : Math.min(...strips.filter((k) => at >= k.top && at <= k.bottom).map((k) => k.width)));

  const joints = strips.slice(1).map((k) => k.top);
  const max = [na, ...joints].map((k) => point(k, widthAt(k))).reduce((a, b) => (b.tau > a.tau + 1e-12 ? b : a));
  const at = point(y, widthAt(y));
  const mean = V / area;
  const flanged = kind === 'i' || kind === 't';
  const junctions = joints.map((k) => ({ y: k, flange: point(k, input.b).tau, web: point(k, input.tw).tau }));

  const profile: { y: number; tau: number }[] = [];
  for (const k of circle ? [{ top: 0, bottom: d, width: 0 }] : strips)
    for (let i = 0; i <= 40; i++) {
      const yy = k.top + ((k.bottom - k.top) * i) / 40;
      profile.push({ y: yy, tau: point(yy, circle ? widthAt(yy) : k.width).tau });
    }

  let webShare: number | undefined;
  if (flanged) {
    // τ is a quadratic in y inside the web, so Simpson's rule is exact.
    const web = strips[1]!;
    const f = (yy: number) => point(yy, web.width).tau;
    const h = web.bottom - web.top;
    webShare = (((f(web.top) + 4 * f((web.top + web.bottom) / 2) + f(web.bottom)) * h) / 6) * (web.width / V);
  }

  const steps = [
    `Area A = ${s(area)} mm²; neutral axis ${s(na)} mm below the top.`,
    circle ? `I = πd⁴/64 = ${s(inertia)} mm⁴.` : kind === 'rect' ? `I = bd³/12 = ${s(inertia)} mm⁴.` : `I = sum of b(y₂³ − y₁³)/3 over the rectangles, measured from the neutral axis = ${s(inertia)} mm⁴.`,
    `Largest stress at ${s(max.y)} mm: Q = ${s(max.q)} mm³ and b = ${s(max.width)} mm, so τ = VQ/(Ib) = ${s(max.tau)} N/mm².`,
    `Mean stress V/A = ${s(mean)} N/mm², so the largest is ${s(max.tau / mean)} times the mean.`,
    at.q === 0 ? `At your level, ${s(y)} mm: this is a free surface, so τ = 0.` : `At your level, ${s(y)} mm: Q = ${s(at.q)} mm³ and b = ${s(at.width)} mm, so τ = ${s(at.tau)} N/mm².`,
  ];
  for (const j of junctions) steps.push(`Where flange meets web, at ${s(j.y)} mm: ${s(j.flange)} N/mm² in the flange jumps to ${s(j.web)} in the web, in the ratio of the widths.`);
  return {
    input,
    area,
    na,
    inertia,
    max,
    at,
    mean,
    junctions,
    ...(webShare === undefined ? {} : { webShare }),
    profile,
    steps,
    answer: `Largest shear stress ${s(max.tau)} N/mm², at ${s(max.y)} mm from the top: ${s(max.tau / mean)} times the mean of ${s(mean)}.`,
  };
}
