/**
 * Curved beam (crane hook) by the Winkler–Bach theory, with the load through the centre of curvature:
 *   rn = A ÷ ∫dA/r,  e = R − rn,  M = P·R
 *   σ(r) = P/A + M(rn − r) ÷ (A·e·r), tension positive
 * Section width runs from bi at the inner side to bo at the outer side, or is a circle.
 * Lengths in mm, load in kN, stress in MPa. Deterministic, no AI.
 */

export type HookShape = 'rectangle' | 'trapezium' | 'circle';

export interface HookInput {
  shape: HookShape;
  /** Inner radius. */
  ri: number;
  /** Depth of the section, or the diameter of the circle. */
  h: number;
  bi: number;
  bo: number;
  /** kN */
  load: number;
}

export interface HookResult {
  input: HookInput;
  ro: number;
  area: number;
  /** Radius of the centroid and of the neutral axis. */
  R: number;
  rn: number;
  e: number;
  /** kN·m */
  moment: number;
  direct: number;
  inner: number;
  outer: number;
  /** The same two stresses from the straight-beam formula. */
  innerStraight: number;
  outerStraight: number;
  answer: string;
}

export const HOOK_EXAMPLES: { label: string; shape: HookShape; ri: string; h: string; bi: string; bo: string; load: string }[] = [
  { label: 'Rectangle', shape: 'rectangle', ri: '40', h: '80', bi: '20', bo: '20', load: '20' },
  { label: 'Trapezium hook', shape: 'trapezium', ri: '50', h: '90', bi: '60', bo: '20', load: '50' },
  { label: 'Round bar', shape: 'circle', ri: '30', h: '40', bi: '40', bo: '40', load: '10' },
  { label: 'Gentle bend', shape: 'rectangle', ri: '400', h: '80', bi: '20', bo: '20', load: '5' },
];

/** Four significant figures, with a real minus sign. */
export function fmtHook(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseHook(shape: HookShape, riText: string, hText: string, biText: string, boText: string, loadText: string): { values?: HookInput; error?: string } {
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const [ri, h, load] = [num(riText), num(hText), num(loadText)];
  let [bi, bo] = [num(biText), num(boText)];
  const size = (v: number) => v >= 5 && v <= 500;
  if (!(ri >= 5 && ri <= 2000)) return { error: 'The inner radius is a number from 5 to 2000 mm.' };
  if (!size(h)) return { error: `The ${shape === 'circle' ? 'diameter' : 'depth'} is a number from 5 to 500 mm.` };
  if (shape === 'circle') [bi, bo] = [h, h];
  else {
    if (!size(bi)) return { error: `The ${shape === 'rectangle' ? 'width' : 'inner width'} is a number from 5 to 500 mm.` };
    if (shape === 'rectangle') bo = bi;
    else if (!size(bo)) return { error: 'The outer width is a number from 5 to 500 mm.' };
  }
  if (ri > 20 * h) return { error: 'The inner radius is more than 20 times the depth. Treat that as a straight beam.' };
  if (!(load >= 0.1 && load <= 5000)) return { error: 'The load is a number from 0.1 to 5000 kN.' };
  return { values: { shape, ri, h, bi, bo, load } };
}

/** Stress at radius r, MPa. */
export function hookStress(o: Pick<HookResult, 'area' | 'rn' | 'e' | 'moment' | 'direct'>, r: number): number {
  return o.direct + (o.moment * 1e6 * (o.rn - r)) / (o.area * o.e * r);
}

export function solveHook(input: HookInput): HookResult {
  const { shape, ri, h, bi, bo, load } = input;
  const ro = ri + h;
  let [area, toCentre, rn, inertia] = [0, h / 2, 0, 0];
  if (shape === 'circle') {
    area = (Math.PI * h * h) / 4;
    rn = (Math.sqrt(ro) + Math.sqrt(ri)) ** 2 / 4;
    inertia = (Math.PI * h ** 4) / 64;
  } else {
    area = ((bi + bo) * h) / 2;
    toCentre = (h * (bi + 2 * bo)) / (3 * (bi + bo));
    rn = area / (((bi * ro - bo * ri) / h) * Math.log(ro / ri) - (bi - bo));
    inertia = (h ** 3 * (bi * bi + 4 * bi * bo + bo * bo)) / (36 * (bi + bo));
  }
  const R = ri + toCentre;
  const e = R - rn;
  const moment = (load * R) / 1000;
  const direct = (load * 1000) / area;
  const part = { area, rn, e, moment, direct };
  const [inner, outer] = [hookStress(part, ri), hookStress(part, ro)];
  const innerStraight = direct + (moment * 1e6 * toCentre) / inertia;
  const outerStraight = direct - (moment * 1e6 * (h - toCentre)) / inertia;
  const more = (inner / innerStraight - 1) * 100;
  return { input, ro, area, R, rn, e, moment, direct, inner, outer, innerStraight, outerStraight, answer: `The inside of the bend carries ${fmtHook(inner)} MPa and the outside ${fmtHook(outer)} MPa. A straight-beam formula would give ${fmtHook(innerStraight)} MPa inside, so the real stress is ${fmtHook(more)}% higher.` };
}
