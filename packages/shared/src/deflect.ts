/**
 * Deflection of statically determinate beams by double integration of EI·y'' = M(x)
 * (Macaulay's method in effect): the bending moment is integrated once for the slope and again for
 * the deflection, and the two constants come from the supports (y = 0 at both supports of a
 * simply supported or overhanging beam; y = 0 and y' = 0 at the fixed end of a cantilever).
 * Loads are typed as in the beams lab (P, UDL, UVL, M). Sagging moment is positive and y is
 * positive upward, so a downward deflection has y < 0. The integration runs over intervals split at
 * every load and support, with Simpson's rule on each piece (exact for the cubic M of a varying
 * load, and for y within rounding at this step size). Deterministic, no AI.
 */

import { analyseBeam, checkBeam, parseLoads, type BeamInput, type BeamKind } from './beam';

export const DEFLECT_LIMITS = { maxE: 1000, maxI: 1e6 } as const;

export interface DeflectInput {
  beam: BeamInput;
  /** Young's modulus in GPa. */
  e: number;
  /** Second moment of area in 10⁶ mm⁴. */
  i: number;
  /** Point where the deflection is reported, m. */
  at: number;
}

export interface DeflectResult {
  input: DeflectInput;
  /** Flexural rigidity in kN·m². */
  ei: number;
  /** Samples for drawing: x (m), y (m, upward positive), slope (rad), M (kN·m). */
  samples: { x: number; y: number; slope: number; m: number }[];
  /** Largest downward deflection (m, positive down) and where; null when nothing deflects down. */
  maxDown: { x: number; value: number } | null;
  /** Largest upward deflection (m) and where, if any part rises. */
  maxUp: { x: number; value: number } | null;
  /** Deflection (m, positive down) and slope (rad) at the chosen point. */
  atPoint: { y: number; slope: number };
  /** Slopes at the ends of the beam (rad). */
  slopeStart: number;
  slopeEnd: number;
  reactions: string[];
  lines: string[];
  answer: string;
}

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showDeflect = s4;
/** Metres to millimetres, 4 significant figures. */
export const showMm = (m: number) => s4(m * 1000);

function num(t: string): number {
  const x = t.trim().replace(/−/g, '-');
  return x === '' ? NaN : Number(x);
}

export function parseDeflection(kind: BeamKind, length: string, a: string, b: string, loads: string, e: string, i: string, at: string): { values?: DeflectInput; error?: string } {
  const L = num(length);
  const beam: BeamInput = { length: L, kind, a: kind === 'simple' ? num(a) : 0, b: kind === 'simple' ? num(b) : L, loads: [] };
  const bad = checkBeam(beam);
  if (bad) return { error: bad };
  const p = parseLoads(loads, L);
  if (!p.loads) return { error: p.error };
  if (!p.loads.length) return { error: 'Add at least one load, such as "P 10 at 2" or "UDL 5".' };
  beam.loads = p.loads;
  const E = num(e);
  if (!Number.isFinite(E) || E <= 0 || E > DEFLECT_LIMITS.maxE) return { error: `E must be above 0 and at most ${DEFLECT_LIMITS.maxE} GPa (steel is about 200).` };
  const I = num(i);
  if (!Number.isFinite(I) || I <= 0 || I > DEFLECT_LIMITS.maxI) return { error: 'I must be above 0 (in 10⁶ mm⁴; for example 100 for a medium steel section).' };
  const x = num(at);
  if (!Number.isFinite(x) || x < 0 || x > L) return { error: `The point for the deflection must be on the beam, from 0 to ${s4(L)} m.` };
  return { values: { beam, e: E, i: I, at: x } };
}

/** Upward reaction forces and the wall couple (sagging-positive moment at x = 0 from the left). */
function supports(beam: BeamInput): { forces: { x: number; up: number }[]; wall: number } {
  const { kind, loads } = beam;
  let total = 0;
  let about0 = 0; // clockwise moment of the loads about x = 0
  for (const l of loads) {
    if (l.type === 'point') {
      total += l.p;
      about0 += l.p * l.x;
    } else if (l.type === 'moment') about0 += l.m;
    else {
      const len = l.to - l.from;
      const f = ((l.w1 + l.w2) / 2) * len;
      // Centroid of the trapezoid from its two triangles.
      const m1 = l.w1 * len * (l.from + len / 3) * 0.5 + l.w2 * len * (l.from + (2 * len) / 3) * 0.5;
      total += f;
      about0 += m1;
    }
  }
  if (kind === 'simple') {
    const { a, b } = beam;
    // Moments about A: R_B (b − a) = Σ loads' clockwise moment about A.
    const aboutA = about0 - total * a;
    const rb = aboutA / (b - a);
    return { forces: [{ x: a, up: total - rb }, { x: b, up: rb }], wall: 0 };
  }
  if (kind === 'fixed-left') return { forces: [{ x: 0, up: total }], wall: -about0 };
  return { forces: [], wall: 0 };
}

/** Sagging bending moment at x from everything to its left (loads exactly at x are not yet counted). */
function momentAt(beam: BeamInput, sup: ReturnType<typeof supports>, x: number): number {
  let m = sup.wall;
  for (const f of sup.forces) if (f.x < x) m += f.up * (x - f.x);
  for (const l of beam.loads) {
    if (l.type === 'point') {
      if (l.x < x) m -= l.p * (x - l.x);
    } else if (l.type === 'moment') {
      if (l.x < x) m += l.m;
    } else if (l.from < x) {
      const u = Math.min(x, l.to) - l.from;
      const d = x - l.from;
      const k = (l.w2 - l.w1) / (l.to - l.from);
      m -= l.w1 * (d * u - (u * u) / 2) + k * ((d * u * u) / 2 - (u * u * u) / 3);
    }
  }
  return m;
}

export function solveDeflection(input: DeflectInput): DeflectResult {
  const { beam, e, i, at } = input;
  const L = beam.length;
  const ei = e * i; // GPa × 10⁶ mm⁴ = 10⁶ kN/m² × 10⁻⁶ m⁴ = kN·m²
  const sup = supports(beam);
  const M = (x: number) => momentAt(beam, sup, x);
  // Breakpoints: ends, supports, the chosen point, every load position.
  const cuts = new Set<number>([0, L, at, beam.a, beam.b]);
  for (const l of beam.loads) {
    if (l.type === 'dist') {
      cuts.add(l.from);
      cuts.add(l.to);
    } else cuts.add(l.x);
  }
  const knots = [...cuts].filter((x) => x >= 0 && x <= L).sort((p, q) => p - q);
  const xs: number[] = [0];
  for (let k = 1; k < knots.length; k++) {
    const lo = knots[k - 1]!;
    const hi = knots[k]!;
    if (hi - lo < 1e-12) continue;
    const n = Math.max(2, Math.ceil(((hi - lo) / L) * 1200));
    for (let j = 1; j <= n; j++) xs.push(j === n ? hi : lo + ((hi - lo) * j) / n);
  }
  // Each piece lies inside one load-free stretch, so evaluate M slightly inside it at the ends.
  const Min = (x0: number, x1: number, t: number) => {
    const eps = (x1 - x0) * 1e-9;
    return M(Math.min(x1 - eps, Math.max(x0 + eps, t)));
  };
  // Base solution with θ(0) = 0 and y(0) = 0 (in units of 1/EI).
  const th = [0];
  const yy = [0];
  for (let k = 1; k < xs.length; k++) {
    const x0 = xs[k - 1]!;
    const x1 = xs[k]!;
    const h = x1 - x0;
    const xm = x0 + h / 2;
    const m0 = Min(x0, x1, x0);
    const mq = Min(x0, x1, x0 + h / 4);
    const mm = Min(x0, x1, xm);
    const m1 = Min(x0, x1, x1);
    const tMid = th[k - 1]! + ((h / 2) / 6) * (m0 + 4 * mq + mm);
    const tEnd = th[k - 1]! + (h / 6) * (m0 + 4 * mm + m1);
    th.push(tEnd);
    yy.push(yy[k - 1]! + (h / 6) * (th[k - 1]! + 4 * tMid + tEnd));
  }
  const idx = (x: number) => {
    let best = 0;
    for (let k = 1; k < xs.length; k++) if (Math.abs(xs[k]! - x) < Math.abs(xs[best]! - x)) best = k;
    return best;
  };
  // y = (Y0 + C1·x + C2) / EI with the boundary conditions.
  let c1 = 0;
  let c2 = 0;
  if (beam.kind === 'simple') {
    const ia = idx(beam.a);
    const ib = idx(beam.b);
    c1 = -(yy[ib]! - yy[ia]!) / (beam.b - beam.a);
    c2 = -yy[ia]! - c1 * beam.a;
  } else if (beam.kind === 'fixed-right') {
    const n = xs.length - 1;
    c1 = -th[n]!;
    c2 = -yy[n]! - c1 * L;
  }
  const samples = xs.map((x, k) => ({ x, y: (yy[k]! + c1 * x + c2) / ei, slope: (th[k]! + c1) / ei, m: M(x) }));
  let kd = -1;
  let ku = -1;
  samples.forEach((s, k) => {
    if (s.y < -1e-15 && (kd < 0 || s.y < samples[kd]!.y)) kd = k;
    if (s.y > 1e-15 && (ku < 0 || s.y > samples[ku]!.y)) ku = k;
  });
  // Refine an interior extreme with the parabola through it and its two neighbours.
  const refine = (k: number, sign: 1 | -1) => {
    const s = samples[k]!;
    if (k === 0 || k === samples.length - 1) return { x: s.x, value: sign * s.y };
    const [a0, a1, a2] = [samples[k - 1]!, s, samples[k + 1]!];
    const h0 = a1.x - a0.x;
    const h1 = a2.x - a1.x;
    const d0 = (a1.y - a0.y) / h0;
    const d1 = (a2.y - a1.y) / h1;
    const curv = (d1 - d0) / ((h0 + h1) / 2);
    if (Math.abs(curv) < 1e-30) return { x: s.x, value: sign * s.y };
    const slopeAt = (d0 + d1) / 2 + (curv * (h0 - h1)) / 4;
    const dx = Math.max(-h0, Math.min(h1, -slopeAt / curv));
    return { x: s.x + dx, value: sign * (s.y + slopeAt * dx + (curv * dx * dx) / 2) };
  };
  const down: DeflectResult['maxDown'] = kd >= 0 ? refine(kd, -1) : null;
  const up: DeflectResult['maxUp'] = ku >= 0 ? refine(ku, 1) : null;
  const ip = idx(at);
  const atPoint = { y: -samples[ip]!.y, slope: samples[ip]!.slope };
  const slopeStart = samples[0]!.slope;
  const slopeEnd = samples[samples.length - 1]!.slope;
  const reactions = analyseBeam(beam).reactions.map((r) => `${r.label} = ${r.text}`);
  const kindText = beam.kind === 'simple' ? `supports at x = ${s4(beam.a)} and ${s4(beam.b)} m: y = 0 at both` : beam.kind === 'fixed-left' ? 'fixed end at x = 0: y = 0 and slope = 0 there' : `fixed end at x = ${s4(L)} m: y = 0 and slope = 0 there`;
  const deg = (r: number) => s4((r * 180) / Math.PI);
  const lines = [
    `EI = ${s4(e)} GPa × ${s4(i)} × 10⁶ mm⁴ = ${s4(ei)} kN·m²`,
    `Reactions: ${reactions.join('; ')}`,
    `EI·y'' = M(x); integrate twice, with the constants from the ${kindText}`,
    `At x = ${s4(at)} m: deflection ${showMm(Math.abs(atPoint.y))} mm ${atPoint.y >= 0 ? 'down' : 'up'}, slope ${s4(atPoint.slope * 1000)} × 10⁻³ rad (${deg(atPoint.slope)}°)`,
    `Slope at x = 0: ${s4(slopeStart * 1000)} × 10⁻³ rad; at x = ${s4(L)} m: ${s4(slopeEnd * 1000)} × 10⁻³ rad`,
  ];
  if (up) lines.push(`Part of the beam rises: up to ${showMm(up.value)} mm at x = ${s4(up.x)} m`);
  const span = Math.abs(beam.b - beam.a);
  const between = down !== null && (beam.kind !== 'simple' || (down.x >= Math.min(beam.a, beam.b) - 1e-9 && down.x <= Math.max(beam.a, beam.b) + 1e-9));
  if (down && between) lines.push(`Largest deflection ÷ ${beam.kind === 'simple' ? 'span' : 'length'} = 1 / ${s4((beam.kind === 'simple' ? span : L) / down.value)} (a common limit for floors is 1/360 of the span)`);
  const answer = down ? `Largest deflection ${showMm(down.value)} mm downward at x = ${s4(down.x)} m (EI = ${s4(ei)} kN·m²).` : up ? `The beam only rises: up to ${showMm(up.value)} mm at x = ${s4(up.x)} m (EI = ${s4(ei)} kN·m²).` : 'No deflection: the loads balance out.';
  return { input, ei, samples, maxDown: down, maxUp: up, atPoint, slopeStart, slopeEnd, reactions, lines, answer };
}

/** For tests and practice: the beam's bending moment from this module's own reactions. */
export function deflectMoment(beam: BeamInput, x: number): number {
  return momentAt(beam, supports(beam), x);
}

