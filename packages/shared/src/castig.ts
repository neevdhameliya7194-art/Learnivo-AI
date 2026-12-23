/**
 * Castigliano's theorem for beams in bending: δ = ∂U/∂P with U = ∫ M² / (2EI) dx.
 * If no load acts at the point, a dummy load Q is put there and set to zero after differentiating:
 *   δ = ∫ M · (∂M/∂Q) / EI dx = ∫ M · m / EI dx, where m is the bending moment from a unit load at the point.
 * Beams: a cantilever fixed at x = 0 and free at x = L, or simply supported at x = 0 and x = L.
 * Loads: point loads P (kN, downward) at a (m) and a uniform load w (kN/m) over the whole span.
 * Units: EI in kN·m² = E (GPa) × I (10⁶ mm⁴); δ in m (shown in mm), U in kN·m (shown in J).
 * The integrals are exact: each piece between load points is a polynomial of degree ≤ 4 and is integrated by
 * three-point Gauss–Legendre. Shear deformation is ignored. Deterministic, no AI.
 */

export type CastigBeam = 'cantilever' | 'simply';

export const CASTIG_LIMITS = { maxLoads: 6, minL: 0.1, maxL: 100, maxP: 10000, maxW: 1000, minE: 0.1, maxE: 1000, minI: 0.001, maxI: 1e6 } as const;

export interface CastigLoad {
  p: number;
  a: number;
}

export interface CastigInput {
  beam: CastigBeam;
  l: number;
  /** GPa */
  e: number;
  /** 10⁶ mm⁴ */
  i: number;
  loads: CastigLoad[];
  /** kN/m over the whole span */
  w: number;
  /** Point where the deflection is wanted, m from the left (fixed) end. */
  x: number;
}

export interface CastigResult {
  input: CastigInput;
  ei: number;
  /** Deflection at x, m (positive = downward). */
  delta: number;
  /** Total strain energy, kN·m. */
  u: number;
  /** True when a real point load acts at x (no dummy load needed). */
  real: boolean;
  /** Support reactions (simply supported) or fixed-end reaction and moment (cantilever). */
  ra: number;
  rb: number;
  /** Deflected shape (m) at 41 points for the drawing. */
  shape: { x: number; d: number }[];
  /** Largest |M| and where. */
  mMax: number;
  xMmax: number;
  answer: string;
}

export function castigShow(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseCastig(beam: string, lText: string, eText: string, iText: string, loadsText: string, wText: string, xText: string): { values?: CastigInput; error?: string } {
  if (beam !== 'cantilever' && beam !== 'simply') return { error: 'Choose a cantilever or a simply supported beam.' };
  const lim = CASTIG_LIMITS;
  const num = (t: string) => (t.trim() ? Number(t.trim()) : NaN);
  const l = num(lText);
  if (!Number.isFinite(l) || l < lim.minL || l > lim.maxL) return { error: `The span L is from ${lim.minL} to ${lim.maxL} m.` };
  const e = num(eText);
  if (!Number.isFinite(e) || e < lim.minE || e > lim.maxE) return { error: `E is from ${lim.minE} to ${lim.maxE} GPa (steel is about 200).` };
  const i = num(iText);
  if (!Number.isFinite(i) || i < lim.minI || i > lim.maxI) return { error: `I is from ${lim.minI} to ${lim.maxI} × 10⁶ mm⁴.` };
  const loads: CastigLoad[] = [];
  const items = loadsText
    .split(/[,;\n]+/)
    .map((s) => s.trim())
    .filter(Boolean);
  if (items.length > lim.maxLoads) return { error: `Use at most ${lim.maxLoads} point loads.` };
  for (const it of items) {
    const m = it.match(/^(\S+)\s*(?:kN)?\s*(?:at|@)\s*(\S+?)\s*(?:m)?$/i);
    if (!m) return { error: `"${it}" should be a load and a place, such as 10 at 2 (kN at m).` };
    const p = Number(m[1]);
    const a = Number(m[2]);
    if (!Number.isFinite(p) || p <= 0 || p > lim.maxP) return { error: `The load in "${it}" must be more than 0 and at most ${lim.maxP} kN.` };
    if (!Number.isFinite(a) || a < 0 || a > l) return { error: `The place in "${it}" must be on the beam, from 0 to ${castigShow(l)} m.` };
    loads.push({ p, a });
  }
  const w = wText.trim() ? Number(wText.trim()) : 0;
  if (!Number.isFinite(w) || w < 0 || w > lim.maxW) return { error: `The uniform load w is from 0 to ${lim.maxW} kN/m.` };
  if (!loads.length && w === 0) return { error: 'Add at least one point load or a uniform load.' };
  const x = num(xText);
  if (beam === 'cantilever' && (!Number.isFinite(x) || x <= 0 || x > l)) return { error: `The point must be after the fixed end: more than 0 and at most ${castigShow(l)} m.` };
  if (beam === 'simply' && (!Number.isFinite(x) || x <= 0 || x >= l)) return { error: `The point must lie between the supports: more than 0 and less than ${castigShow(l)} m.` };
  return { values: { beam, l, e, i, loads, w, x } };
}

/** Bending moment (kN·m, sagging positive) from the applied loads. */
export function castigMoment(inp: Pick<CastigInput, 'beam' | 'l' | 'loads' | 'w'>, x: number): number {
  const { beam, l, loads, w } = inp;
  if (beam === 'cantilever') {
    // Free body to the right of the section: every load further out bends it downward (hogging).
    let m = -(w * (l - x) ** 2) / 2;
    for (const ld of loads) if (ld.a > x) m -= ld.p * (ld.a - x);
    return m;
  }
  const ra = loads.reduce((s, ld) => s + (ld.p * (l - ld.a)) / l, 0) + (w * l) / 2;
  let m = ra * x - (w * x * x) / 2;
  for (const ld of loads) if (ld.a < x) m -= ld.p * (x - ld.a);
  return m;
}

/** Moment from a unit downward load at x0 (the dummy-load moment ∂M/∂Q). */
export function castigUnitMoment(beam: CastigBeam, l: number, x0: number, x: number): number {
  if (beam === 'cantilever') return x < x0 ? -(x0 - x) : 0;
  return x <= x0 ? ((l - x0) * x) / l : (x0 * (l - x)) / l;
}

const GX = [-Math.sqrt(3 / 5), 0, Math.sqrt(3 / 5)];
const GW = [5 / 9, 8 / 9, 5 / 9];

function integrate(f: (x: number) => number, cuts: number[]): number {
  const pts = [...new Set(cuts.map((c) => Number(c.toPrecision(12))))].sort((a, b) => a - b);
  let s = 0;
  for (let k = 0; k + 1 < pts.length; k++) {
    const a = pts[k]!;
    const b = pts[k + 1]!;
    if (b - a < 1e-12) continue;
    const h = (b - a) / 2;
    const c = (a + b) / 2;
    for (let g = 0; g < 3; g++) s += GW[g]! * h * f(c + h * GX[g]!);
  }
  return s;
}

function deflectionAt(inp: CastigInput, ei: number, x0: number): number {
  const cuts = [0, inp.l, x0, ...inp.loads.map((ld) => ld.a)];
  return integrate((x) => (castigMoment(inp, x) * castigUnitMoment(inp.beam, inp.l, x0, x)) / ei, cuts);
}

export function solveCastig(input: CastigInput): CastigResult {
  const ei = input.e * input.i;
  const cuts = [0, input.l, ...input.loads.map((ld) => ld.a)];
  const u = integrate((x) => castigMoment(input, x) ** 2 / (2 * ei), cuts);
  const delta = deflectionAt(input, ei, input.x);
  const real = input.loads.some((ld) => Math.abs(ld.a - input.x) < 1e-9);
  const total = input.loads.reduce((s, ld) => s + ld.p, 0) + input.w * input.l;
  let ra: number;
  let rb: number;
  if (input.beam === 'simply') {
    ra = input.loads.reduce((s, ld) => s + (ld.p * (input.l - ld.a)) / input.l, 0) + (input.w * input.l) / 2;
    rb = total - ra;
  } else {
    ra = total;
    rb = -castigMoment(input, 0);
  }
  const shape = Array.from({ length: 41 }, (_, k) => {
    const x = (input.l * k) / 40;
    const zero = input.beam === 'cantilever' ? k === 0 : k === 0 || k === 40;
    return { x, d: zero ? 0 : deflectionAt(input, ei, x) };
  });
  let mMax = 0;
  let xMmax = 0;
  for (let k = 0; k <= 400; k++) {
    const x = (input.l * k) / 400;
    for (const xx of [x, ...input.loads.map((ld) => ld.a)]) {
      const m = Math.abs(castigMoment(input, xx));
      if (m > mMax + 1e-12) {
        mMax = m;
        xMmax = xx;
      }
    }
  }
  const how = real ? 'a real load acts there, so δ = ∂U/∂P' : 'a dummy load Q is put there and set to zero after differentiating';
  const dir = delta >= 0 ? 'down' : 'up';
  const answer = `δ at x = ${castigShow(input.x)} m is ${castigShow(Math.abs(delta) * 1000)} mm ${dir} (EI = ${castigShow(ei)} kN·m²; ${how}). Strain energy U = ${castigShow(u * 1000)} J.`;
  return { input, ei, delta, u, real, ra, rb, shape, mMax, xMmax, answer };
}
