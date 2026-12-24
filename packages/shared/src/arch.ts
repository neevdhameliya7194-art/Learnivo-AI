/**
 * Three-hinged parabolic arch.
 * Supports A (x = 0) and B (x = L) are pinned at the same level and a third hinge sits at the crown,
 * so statics alone solves the arch:
 *   y = 4h·x(L − x)/L²                      the shape (rise h at mid-span)
 *   VB = Σ(load × distance from A)/L,  VA = total load − VB
 *   H = M₀C / h                             M₀C = bending moment at mid-span of a straight beam
 *   M = M₀ − H·y                            the thrust takes away most of the beam moment
 *   N = H cos θ + V sin θ,  Q = V cos θ − H sin θ   with tan θ = dy/dx
 * Loads act downward: a uniform load from A over a covered length, and up to four point loads.
 * Deterministic, no AI.
 */

export const ARCH_LIMITS = { minSpan: 1, maxSpan: 200, minRise: 0.1, maxUdl: 1000, maxLoads: 4, maxLoad: 10000 } as const;

export interface ArchPointLoad {
  /** Downward load in kN. */
  load: number;
  /** Distance from the left support in metres. */
  at: number;
}

export interface ArchInput {
  /** Span L in metres. */
  span: number;
  /** Rise h of the crown in metres. */
  rise: number;
  /** Uniform load in kN per metre of span; 0 for none. */
  udl: number;
  /** Length covered by the uniform load, measured from the left support. */
  cover: number;
  loads: ArchPointLoad[];
  /** Section distance from the left support in metres. */
  x: number;
}

export interface ArchSection {
  x: number;
  /** Height of the arch at the section in metres. */
  y: number;
  /** Slope of the arch in degrees; positive while it still climbs. */
  slopeDeg: number;
  /** Bending moment of a straight beam with the same loads, kN·m. */
  beamMoment: number;
  /** Bending moment in the arch, kN·m; sagging is positive. */
  moment: number;
  /** Vertical shear just left of the section, kN. */
  shear: number;
  /** Normal thrust along the arch, kN. */
  normalThrust: number;
  /** Radial shear across the arch, kN. */
  radialShear: number;
}

export interface ArchExtreme {
  value: number;
  x: number;
}

export interface ArchResult {
  input: ArchInput;
  total: number;
  va: number;
  vb: number;
  /** Beam moment at mid-span, kN·m. */
  crownBeamMoment: number;
  /** Horizontal thrust H, kN. */
  thrust: number;
  section: ArchSection;
  /** Largest sagging moment (value 0 when there is none). */
  maxSag: ArchExtreme;
  /** Largest hogging moment as a positive number (value 0 when there is none). */
  maxHog: ArchExtreme;
  /** Points along the span for drawing: height and arch moment. */
  curve: { x: number; y: number; moment: number }[];
  steps: string[];
  answer: string;
}

/** Rounding noise such as 0.30000000000000004 removed. */
function tidy(v: number): number {
  const r = Number(v.toFixed(9));
  return r === 0 ? 0 : r;
}

/** 4 significant figures with a proper minus sign. */
export function archShow(v: number): string {
  const t = tidy(v);
  const n = Number.isInteger(t) ? t : Number(t.toPrecision(4));
  return String(n).replace('-', '−');
}

const NUMBER = /^(\d+\.?\d*|\.\d+)$/;

function read(text: string): number | undefined {
  const t = text.trim();
  return NUMBER.test(t) ? Number(t) : undefined;
}

export function parseArch(span: string, rise: string, udl: string, cover: string, loads: string, x: string): { values?: ArchInput; error?: string } {
  const A = ARCH_LIMITS;
  const L = read(span);
  if (L === undefined || L < A.minSpan || L > A.maxSpan) return { error: `Type a span from ${A.minSpan} to ${A.maxSpan} m.` };
  const h = read(rise);
  if (h === undefined || h < A.minRise || h > L) return { error: `Type a rise (the height of the crown) from ${A.minRise} m up to the span of ${archShow(L)} m.` };
  const w = read(udl);
  if (w === undefined || w > A.maxUdl) return { error: `Type a uniform load from 0 to ${A.maxUdl} kN/m. Use 0 for none.` };
  let c = L;
  if (w > 0) {
    const got = read(cover);
    if (got === undefined || !(got > 0) || got > L) return { error: `The uniform load starts at the left support, so type a covered length above 0 and up to the span of ${archShow(L)} m.` };
    c = got;
  }
  const tokens = loads
    .split(/[,;\n]+/)
    .map((t) => t.trim())
    .filter((t) => t.length > 0);
  if (tokens.length > A.maxLoads) return { error: `Keep to ${A.maxLoads} point loads at most.` };
  const list: ArchPointLoad[] = [];
  for (const t of tokens) {
    const parts = t.split('@').map((p) => p.trim());
    const load = parts.length === 2 ? read(parts[0]!) : undefined;
    const at = parts.length === 2 ? read(parts[1]!) : undefined;
    if (load === undefined || at === undefined) return { error: `"${t}" is not a point load. Write each one as load@distance from the left support, such as 100@5.` };
    if (!(load > 0) || load > A.maxLoad) return { error: `Keep every point load above 0 and up to ${A.maxLoad} kN. Loads act downward.` };
    if (!(at > 0) || !(at < L)) return { error: `Each point load must sit between the supports: a distance above 0 and below the span of ${archShow(L)} m.` };
    list.push({ load, at });
  }
  if (w === 0 && list.length === 0) return { error: 'Add a uniform load or a point load, or the arch carries nothing.' };
  const at = read(x);
  if (at === undefined || at > L) return { error: `Type a section distance from 0 to the span of ${archShow(L)} m, measured from the left support.` };
  list.sort((p, q) => p.at - q.at);
  return { values: { span: L, rise: h, udl: w, cover: c, loads: list, x: at } };
}

/** Height of the parabolic arch at x. */
export function archHeight(input: ArchInput, x: number): number {
  return (4 * input.rise * x * (input.span - x)) / (input.span * input.span);
}

/** Bending moment at x of a simply supported beam with the same loads. */
function beamMoment(input: ArchInput, va: number, x: number): number {
  const covered = Math.min(x, input.cover);
  let m = va * x - input.udl * covered * (x - covered / 2);
  for (const p of input.loads) if (p.at < x) m -= p.load * (x - p.at);
  return m;
}

/** Vertical shear just left of x. */
function beamShear(input: ArchInput, va: number, x: number): number {
  let v = va - input.udl * Math.min(x, input.cover);
  for (const p of input.loads) if (p.at < x) v -= p.load;
  return v;
}

export function solveArch(input: ArchInput): ArchResult {
  const { span: L, rise: h, udl: w, cover: c, loads, x } = input;
  const show = archShow;
  const udlTotal = w * c;
  const total = tidy(udlTotal + loads.reduce((s, p) => s + p.load, 0));
  const momentAboutA = (udlTotal * c) / 2 + loads.reduce((s, p) => s + p.load * p.at, 0);
  const vb = tidy(momentAboutA / L);
  const va = tidy(total - vb);
  const crownBeamMoment = tidy(beamMoment(input, va, L / 2));
  const thrust = tidy(crownBeamMoment / h);
  const archMoment = (at: number) => beamMoment(input, va, at) - thrust * archHeight(input, at);

  const y = tidy(archHeight(input, x));
  const m0 = tidy(beamMoment(input, va, x));
  const moment = tidy(archMoment(x));
  const tan = (4 * h * (L - 2 * x)) / (L * L);
  const theta = Math.atan(tan);
  const shear = tidy(beamShear(input, va, x));
  const normalThrust = tidy(thrust * Math.cos(theta) + shear * Math.sin(theta));
  const radialShear = tidy(shear * Math.cos(theta) - thrust * Math.sin(theta));
  const section: ArchSection = { x, y, slopeDeg: tidy((theta * 180) / Math.PI), beamMoment: m0, moment, shear, normalThrust, radialShear };

  // The moment is a parabola between neighbouring break points, so its peaks are found exactly.
  const breaks = [...new Set([0, ...loads.map((p) => p.at), ...(w > 0 && c < L ? [c] : []), L])].sort((p, q) => p - q);
  let maxSag: ArchExtreme = { value: 0, x: 0 };
  let maxHog: ArchExtreme = { value: 0, x: 0 };
  const consider = (at: number) => {
    const m = tidy(archMoment(at));
    if (m > maxSag.value + 1e-7) maxSag = { value: m, x: tidy(at) };
    if (-m > maxHog.value + 1e-7) maxHog = { value: -m, x: tidy(at) };
  };
  for (let i = 0; i + 1 < breaks.length; i++) {
    const a = breaks[i]!;
    const b = breaks[i + 1]!;
    const ma = archMoment(a);
    const mb = archMoment(b);
    const mid = archMoment((a + b) / 2);
    const curv = (ma + mb) / 2 - mid;
    const lin = (mb - ma) / 2;
    consider(a);
    if (Math.abs(curv) > 1e-12) {
      const t = -lin / (2 * curv);
      if (t > -1 && t < 1) consider((a + b) / 2 + (t * (b - a)) / 2);
    }
    consider(b);
  }

  const xs = new Set<number>(breaks);
  for (let i = 0; i <= 60; i++) xs.add(tidy((L * i) / 60));
  const curve = [...xs].sort((p, q) => p - q).map((at) => ({ x: at, y: archHeight(input, at), moment: tidy(archMoment(at)) }));

  const kind = moment > 0 ? ' (sagging)' : moment < 0 ? ' (hogging)' : '';
  const loadParts = [...(w > 0 ? [`${show(w)} × ${show(c)}`] : []), ...loads.map((p) => show(p.load))];
  const momentParts = [...(w > 0 ? [`${show(udlTotal)} × ${show(c / 2)}`] : []), ...loads.map((p) => `${show(p.load)} × ${show(p.at)}`)];
  const steps = [
    w === 0 && loads.length === 1 ? `Total load W = ${show(total)} kN.` : `Total load W = ${loadParts.join(' + ')} = ${show(total)} kN.`,
    `Moments about A: VB = (${momentParts.join(' + ')})/${show(L)} = ${show(vb)} kN, and VA = W − VB = ${show(va)} kN.`,
    `The crown hinge cannot carry a moment: H × h = M₀C, the beam moment at mid-span, ${show(crownBeamMoment)} kN·m. So H = ${show(crownBeamMoment)}/${show(h)} = ${show(thrust)} kN.`,
    `Height at x = ${show(x)} m: y = 4h·x(L − x)/L² = ${show(y)} m.`,
    `Beam moment there M₀ = ${show(m0)} kN·m; arch moment M = M₀ − H·y = ${show(m0)} − ${show(thrust)} × ${show(y)} = ${show(moment)} kN·m${kind}.`,
    `Slope: tan θ = 4h(L − 2x)/L² = ${show(tan)}, θ = ${show(section.slopeDeg)}°; vertical shear just left of the section V = ${show(shear)} kN.`,
    `Normal thrust N = H cos θ + V sin θ = ${show(normalThrust)} kN; radial shear Q = V cos θ − H sin θ = ${show(radialShear)} kN.`,
  ];
  const peaks =
    maxSag.value === 0 && maxHog.value === 0
      ? 'The bending moment is zero all along the arch: a parabola is the natural shape for a uniform load over the whole span, so the arch works in pure compression.'
      : `${maxSag.value > 0 ? `The largest sagging moment is ${show(maxSag.value)} kN·m at ${show(maxSag.x)} m` : 'There is no sagging moment'} and ${maxHog.value > 0 ? `the largest hogging moment is ${show(maxHog.value)} kN·m at ${show(maxHog.x)} m` : 'there is no hogging moment'}.`;
  const answer = `The supports carry VA = ${show(va)} kN and VB = ${show(vb)} kN, and each is pushed outward by a horizontal thrust H = ${show(thrust)} kN. At x = ${show(x)} m the arch is ${show(y)} m high and its bending moment is ${show(moment)} kN·m${kind}, against ${show(m0)} kN·m in a straight beam; the normal thrust is ${show(normalThrust)} kN and the radial shear ${show(radialShear)} kN. ${peaks}`;
  return { input, total, va, vb, crownBeamMoment, thrust, section, maxSag, maxHog, curve, steps, answer };
}
