/**
 * Plastic bending of a steel section (elastic–perfectly plastic, equal yield in tension and
 * compression): the elastic modulus Z = I ÷ y_max about the centroid, the plastic modulus S about
 * the equal-area axis, the shape factor S ÷ Z, the yield moment fy·Z and the plastic moment fy·S.
 * Lengths in mm, stress in N/mm². Deterministic, no AI.
 */

export type PlasticShape = 'rect' | 'i' | 't' | 'round';

/** A strip of width b between heights lo and hi, measured from the bottom. */
export interface PlasticStrip {
  b: number;
  lo: number;
  hi: number;
}

export interface PlasticInput {
  shape: PlasticShape;
  /** rect: b, d. i: width, depth, flange, web. t: the same, flange on top. round: outer and inner diameter. */
  dims: number[];
  fy: number;
}

export interface PlasticResult {
  input: PlasticInput;
  depth: number;
  area: number;
  /** Heights of the two neutral axes above the bottom. */
  elasticAxis: number;
  plasticAxis: number;
  inertia: number;
  yMax: number;
  z: number;
  s: number;
  shapeFactor: number;
  /** kN·m */
  yieldMoment: number;
  plasticMoment: number;
  strips: PlasticStrip[];
  answer: string;
}

export const PLASTIC_INFO: Record<PlasticShape, { label: string; dims: string; count: number; first: string }> = {
  rect: { label: 'Rectangle', dims: 'Width b and depth d, mm', count: 2, first: '100 200' },
  i: { label: 'I-section', dims: 'Width, depth, flange, web, mm', count: 4, first: '150 300 12 8' },
  t: { label: 'T-section', dims: 'Width, depth, flange, web, mm', count: 4, first: '100 110 10 10' },
  round: { label: 'Round bar or tube', dims: 'Outer and inner diameter, mm', count: 2, first: '100 0' },
};

export const PLASTIC_EXAMPLES: { label: string; shape: PlasticShape; dims: string; fy: string }[] = [
  { label: 'Rectangle', shape: 'rect', dims: '100 200', fy: '250' },
  { label: 'I-section', shape: 'i', dims: '150 300 12 8', fy: '250' },
  { label: 'T-section', shape: 't', dims: '100 110 10 10', fy: '250' },
  { label: 'Thin tube', shape: 'round', dims: '100 90', fy: '250' },
];

export function fmtPlastic(v: number): string {
  if (Math.abs(v) < 1e-12) return '0';
  const s = Number(v.toPrecision(4));
  if (Math.abs(s) < 1e6) return String(s).replace('-', '−');
  const e = Math.floor(Math.log10(Math.abs(s)));
  const sup = String(e).split('').map((d) => '⁰¹²³⁴⁵⁶⁷⁸⁹'[Number(d)]).join('');
  return `${Number((s / 10 ** e).toPrecision(4))} × 10${sup}`.replace('-', '−');
}

export function parsePlastic(shape: PlasticShape, dimsText: string, fyText: string): { values?: PlasticInput; error?: string } {
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s) ? Number(s) : NaN);
  const dims = dimsText.trim().split(/[\s,×x]+/i).filter(Boolean).map(num);
  const info = PLASTIC_INFO[shape];
  if (dims.length !== info.count || dims.some((v) => !Number.isFinite(v))) return { error: `Give ${info.count} numbers in this order: ${info.dims.toLowerCase()}.` };
  const solid = shape === 'round' ? dims.slice(0, 1) : dims;
  if (solid.some((v) => v < 1 || v > 2000)) return { error: 'Sizes are numbers from 1 to 2000 mm.' };
  if (shape === 'round' && dims[1]! >= dims[0]!) return { error: 'The inner diameter must be smaller than the outer one. Use 0 for a solid bar.' };
  if (shape === 'i' || shape === 't') {
    const [w, d, tf, tw] = dims as [number, number, number, number];
    if (tw > w) return { error: 'The web cannot be thicker than the flange is wide.' };
    if ((shape === 'i' ? 2 : 1) * tf >= d) return { error: `The flange${shape === 'i' ? 's are' : ' is'} too thick for this depth: no web is left.` };
  }
  const fy = num(fyText.trim());
  if (!(fy >= 50 && fy <= 2000)) return { error: 'The yield stress is a number from 50 to 2000 N/mm².' };
  return { values: { shape, dims, fy } };
}

function stripsOf(shape: PlasticShape, dims: readonly number[]): PlasticStrip[] {
  const [p, q, tf, tw] = [dims[0]!, dims[1]!, dims[2] ?? 0, dims[3] ?? 0];
  if (shape === 'rect') return [{ b: p, lo: 0, hi: q }];
  if (shape === 't') return [{ b: tw, lo: 0, hi: q - tf }, { b: p, lo: q - tf, hi: q }];
  if (shape === 'i') return [{ b: p, lo: 0, hi: tf }, { b: tw, lo: tf, hi: q - tf }, { b: p, lo: q - tf, hi: q }];
  return [];
}

export function solvePlastic(input: PlasticInput): PlasticResult {
  const { shape, dims, fy } = input;
  const strips = stripsOf(shape, dims);
  let [depth, area, elasticAxis, plasticAxis, inertia, s] = [0, 0, 0, 0, 0, 0];
  if (shape === 'round') {
    const [D, d] = [dims[0]!, dims[1]!];
    depth = D;
    area = (Math.PI / 4) * (D ** 2 - d ** 2);
    elasticAxis = plasticAxis = D / 2;
    inertia = (Math.PI / 64) * (D ** 4 - d ** 4);
    s = (D ** 3 - d ** 3) / 6;
  } else {
    depth = dims[1]!;
    area = strips.reduce((t, r) => t + r.b * (r.hi - r.lo), 0);
    elasticAxis = strips.reduce((t, r) => t + (r.b * (r.hi ** 2 - r.lo ** 2)) / 2, 0) / area;
    inertia = strips.reduce((t, r) => t + (r.b * (r.hi - r.lo) ** 3) / 12 + r.b * (r.hi - r.lo) * ((r.hi + r.lo) / 2 - elasticAxis) ** 2, 0);
    // Climb from the bottom until half the area is below.
    let left = area / 2;
    for (const r of strips) {
      const own = r.b * (r.hi - r.lo);
      if (left <= own * (1 + 1e-12)) {
        plasticAxis = r.lo + left / r.b;
        break;
      }
      left -= own;
    }
    // First moment of area about the plastic axis, both sides counted as positive.
    const half = (b: number, lo: number, hi: number) => (hi > lo ? (b * (hi ** 2 - lo ** 2)) / 2 : 0);
    s = strips.reduce((t, r) => t + half(r.b, Math.max(r.lo - plasticAxis, 0), r.hi - plasticAxis) + half(r.b, Math.max(plasticAxis - r.hi, 0), plasticAxis - r.lo), 0);
  }
  const yMax = Math.max(elasticAxis, depth - elasticAxis);
  const z = inertia / yMax;
  const [yieldMoment, plasticMoment] = [(fy * z) / 1e6, (fy * s) / 1e6];
  const f = fmtPlastic;
  const answer = `The section first yields at ${f(yieldMoment)} kN·m and becomes a plastic hinge at ${f(plasticMoment)} kN·m. Shape factor ${f(s / z)}.`;
  return { input, depth, area, elasticAxis, plasticAxis, inertia, yMax, z, s, shapeFactor: s / z, yieldMoment, plasticMoment, strips, answer };
}
