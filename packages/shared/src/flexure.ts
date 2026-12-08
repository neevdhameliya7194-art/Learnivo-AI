/**
 * Bending stress in a beam from the flexure formula σ = My/I, for a rectangular, solid round
 * or hollow round section: second moment of area, section modulus, the greatest stress and,
 * when an allowable stress is given, the largest moment the section can carry.
 * Units: kN·m, mm, MPa. Deterministic, no AI.
 */

export type FlexureShape = 'rect' | 'round' | 'tube';
export const FLEXURE_SHAPES: { id: FlexureShape; name: string; first: string; second: string }[] = [
  { id: 'rect', name: 'Rectangle', first: 'Width b (mm)', second: 'Depth h (mm)' },
  { id: 'round', name: 'Solid round', first: 'Diameter d (mm)', second: '' },
  { id: 'tube', name: 'Hollow round', first: 'Outer diameter D (mm)', second: 'Inner diameter d (mm)' },
];

export interface FlexureInput {
  shape: FlexureShape;
  /** kN·m, taken as a size (the sign only says which face is in tension). */
  moment: number;
  /** Width b, diameter d or outer diameter D, in mm. */
  first: number;
  /** Depth h or inner diameter d, in mm; unused for a solid round bar. */
  second: number;
  /** MPa; undefined when not given. */
  allowable?: number;
}

export interface FlexureResult {
  input: FlexureInput;
  /** mm⁴ */
  inertia: number;
  /** mm */
  y: number;
  /** mm³ */
  modulus: number;
  /** MPa */
  stress: number;
  /** kN·m; only with an allowable stress. */
  capacity?: number;
  safe?: boolean;
  answer: string;
  lines: { id: 'i' | 'y' | 'z' | 'stress' | 'capacity' | 'verdict'; text: string }[];
}

/** Four significant figures; large values as a power of ten, as section tables print them. */
export const showFlex = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  if (Math.abs(x) >= 1e5) {
    const e = Math.floor(Math.log10(Math.abs(x)));
    const m = Number((x / 10 ** e).toPrecision(4));
    return m === 10 ? `1 × 10^${e + 1}` : `${m} × 10^${e}`;
  }
  return String(Number(x.toPrecision(4))).replace('-', '−');
};

const num = (text: string) => {
  const t = text.trim().replace(/,/g, '');
  return /^(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

export function parseFlexure(shape: FlexureShape, momentText: string, firstText: string, secondText: string, allowableText: string): { values?: FlexureInput; error?: string } {
  const info = FLEXURE_SHAPES.find((s) => s.id === shape)!;
  const fields: [string, string, number][] = [
    [momentText, 'Bending moment (kN·m)', 1e6],
    [firstText, info.first, 1e5],
    ...(shape === 'round' ? [] : ([[secondText, info.second, 1e5]] as [string, string, number][])),
  ];
  const v: number[] = [];
  for (const [text, name, max] of fields) {
    const short = name.replace(/ \(.*\)$/, '');
    if (text.trim() === '') return { error: `Type the ${short.charAt(0).toLowerCase() + short.slice(1)}.` };
    const x = num(text);
    if (Number.isNaN(x)) return { error: `${short}: "${text.trim()}" is not a positive number.` };
    if (x <= 0) return { error: `${short} must be more than 0.` };
    if (x > max) return { error: `${short} is too large: use ${max.toLocaleString('en-US')} or less.` };
    v.push(x);
  }
  if (shape === 'tube' && v[2]! >= v[1]!) return { error: 'The inner diameter must be smaller than the outer diameter.' };
  let allowable: number | undefined;
  if (allowableText.trim() !== '') {
    allowable = num(allowableText);
    if (Number.isNaN(allowable)) return { error: `Allowable stress: "${allowableText.trim()}" is not a positive number.` };
    if (allowable <= 0) return { error: 'Allowable stress must be more than 0, or leave it empty.' };
    if (allowable > 1e5) return { error: 'Allowable stress is in MPa: use 100,000 or less.' };
  }
  return { values: { shape, moment: v[0]!, first: v[1]!, second: shape === 'round' ? 0 : v[2]!, allowable } };
}

export function solveFlexure(input: FlexureInput): FlexureResult {
  const { shape, moment, first, second, allowable } = input;
  const n = showFlex;
  let inertia: number;
  let y: number;
  let iText: string;
  let yText: string;
  if (shape === 'rect') {
    inertia = (first * second ** 3) / 12;
    y = second / 2;
    iText = `I = bh³/12 = ${n(first)} × ${n(second)}³/12`;
    yText = `y = h/2 = ${n(y)} mm`;
  } else if (shape === 'round') {
    inertia = (Math.PI * first ** 4) / 64;
    y = first / 2;
    iText = `I = πd⁴/64 = π × ${n(first)}⁴/64`;
    yText = `y = d/2 = ${n(y)} mm`;
  } else {
    inertia = (Math.PI * (first ** 4 - second ** 4)) / 64;
    y = first / 2;
    iText = `I = π(D⁴ − d⁴)/64 = π × (${n(first)}⁴ − ${n(second)}⁴)/64`;
    yText = `y = D/2 = ${n(y)} mm`;
  }
  const modulus = inertia / y;
  const stress = (moment * 1e6) / modulus;
  const lines: FlexureResult['lines'] = [
    { id: 'i', text: `Second moment of area about the neutral axis: ${iText} = ${n(inertia)} mm⁴` },
    { id: 'y', text: `Distance from the neutral axis to the outer fibre: ${yText}` },
    { id: 'z', text: `Section modulus: Z = I/y = ${n(inertia)}/${n(y)} = ${n(modulus)} mm³` },
    { id: 'stress', text: `Greatest bending stress: σ = M/Z = ${n(moment)} × 10^6 N·mm/${n(modulus)} mm³ = ${n(stress)} MPa, tension on one face and compression on the other.` },
  ];
  let capacity: number | undefined;
  let safe: boolean | undefined;
  if (allowable !== undefined) {
    capacity = (allowable * modulus) / 1e6;
    safe = stress <= allowable;
    lines.push({ id: 'capacity', text: `Largest moment the section can carry: M = σ(allowable) × Z = ${n(allowable)} × ${n(modulus)} N·mm = ${n(capacity)} kN·m` });
    lines.push({
      id: 'verdict',
      text: safe
        ? `${n(stress)} MPa is within the allowable ${n(allowable)} MPa, so the section is safe in bending.`
        : `${n(stress)} MPa is more than the allowable ${n(allowable)} MPa, so the section is not safe in bending: use a deeper or larger section.`,
    });
  }
  return { input, inertia, y, modulus, stress, capacity, safe, answer: `σ = ${n(stress)} MPa (Z = ${n(modulus)} mm³)`, lines };
}
