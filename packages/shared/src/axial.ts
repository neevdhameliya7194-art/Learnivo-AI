/**
 * Axial loading of a round bar made of one or more segments in series (a stepped bar):
 * stress, strain and change of length of every segment from Hooke's law, the total change of
 * length, the highest stress and the factor of safety against yielding.
 * Units: kN, mm, MPa (N/mm²), GPa. Deterministic, no AI.
 */

export interface AxialSegment {
  /** mm */
  length: number;
  /** mm */
  diameter: number;
}

export interface AxialInput {
  /** kN; positive is tension, negative is compression. */
  force: number;
  /** GPa */
  modulus: number;
  segments: AxialSegment[];
  /** MPa; undefined when not given. */
  yieldStrength?: number;
}

export interface AxialRow {
  index: number;
  length: number;
  diameter: number;
  /** mm² */
  area: number;
  /** MPa, signed. */
  stress: number;
  strain: number;
  /** mm, signed. */
  change: number;
  lines: string[];
}

export interface AxialResult {
  input: AxialInput;
  rows: AxialRow[];
  /** mm, signed. */
  total: number;
  maxStress: number;
  maxIndex: number;
  factor?: number;
  answer: string;
  totalLine: string;
  maxLine: string;
  factorLine?: string;
}

export const MAX_AXIAL_SEGMENTS = 5;

/** Four significant figures, without trailing zeros and with a real minus sign. */
export const showAxial = (x: number): string => {
  if (!Number.isFinite(x)) return '—';
  if (Math.abs(x) < 1e-12) return '0';
  const s = Number(x.toPrecision(4));
  return (Math.abs(s) < 1e-4 ? s.toExponential(3).replace(/\.?0+e/, 'e').replace('e-', ' × 10^−').replace('e+', ' × 10^') : String(s)).replace(/^-/, '−');
};

const num = (text: string) => {
  const t = text.trim().replace('−', '-').replace(/,/g, '');
  return /^-?(\d+\.?\d*|\.\d+)$/.test(t) ? Number(t) : NaN;
};

/** One segment per line: length and diameter in mm. */
export function parseAxial(forceText: string, modulusText: string, segmentsText: string, yieldText: string): { values?: AxialInput; error?: string } {
  if (forceText.trim() === '') return { error: 'Type the axial force in kN (negative for compression).' };
  const force = num(forceText);
  if (Number.isNaN(force)) return { error: `Force: "${forceText.trim()}" is not a number.` };
  if (force === 0) return { error: 'With no force there is no stress. Type a force that is not 0.' };
  if (Math.abs(force) > 1e6) return { error: 'Force: use 1,000,000 kN or less.' };
  if (modulusText.trim() === '') return { error: 'Type Young’s modulus E in GPa (about 200 for steel).' };
  const modulus = num(modulusText);
  if (Number.isNaN(modulus)) return { error: `E: "${modulusText.trim()}" is not a number.` };
  if (modulus <= 0) return { error: 'E must be more than 0.' };
  if (modulus > 2000) return { error: 'E is in GPa: use 2,000 or less (steel is about 200).' };
  const lines = segmentsText.split(/\n|;/).map((l) => l.trim()).filter(Boolean);
  if (lines.length === 0) return { error: 'Type at least one segment as its length and diameter in mm, such as 500 20.' };
  if (lines.length > MAX_AXIAL_SEGMENTS) return { error: `Use ${MAX_AXIAL_SEGMENTS} segments or fewer.` };
  const segments: AxialSegment[] = [];
  for (let i = 0; i < lines.length; i++) {
    const parts = lines[i]!.split(/[\s,]+/).filter(Boolean);
    if (parts.length !== 2) return { error: `Segment ${i + 1}: type two numbers, the length and the diameter in mm.` };
    const [length, diameter] = parts.map(num) as [number, number];
    if (Number.isNaN(length) || Number.isNaN(diameter)) return { error: `Segment ${i + 1}: "${lines[i]}" has something that is not a number.` };
    if (length <= 0 || diameter <= 0) return { error: `Segment ${i + 1}: the length and the diameter must be more than 0.` };
    if (length > 1e6 || diameter > 1e5) return { error: `Segment ${i + 1}: that is too large. Lengths and diameters are in mm.` };
    segments.push({ length, diameter });
  }
  let yieldStrength: number | undefined;
  if (yieldText.trim() !== '') {
    yieldStrength = num(yieldText);
    if (Number.isNaN(yieldStrength)) return { error: `Yield strength: "${yieldText.trim()}" is not a number.` };
    if (yieldStrength <= 0) return { error: 'Yield strength must be more than 0, or leave it empty.' };
    if (yieldStrength > 1e5) return { error: 'Yield strength is in MPa: use 100,000 or less.' };
  }
  return { values: { force, modulus, segments, yieldStrength } };
}

export function solveAxial(input: AxialInput): AxialResult {
  const { force, modulus, segments, yieldStrength } = input;
  const n = showAxial;
  const rows: AxialRow[] = segments.map((s, i) => {
    const area = (Math.PI * s.diameter * s.diameter) / 4;
    const stress = (force * 1000) / area;
    const strain = stress / (modulus * 1000);
    const change = strain * s.length;
    return {
      index: i + 1,
      length: s.length,
      diameter: s.diameter,
      area,
      stress,
      strain,
      change,
      lines: [
        `A = πd²/4 = π × ${n(s.diameter)}²/4 = ${n(area)} mm²`,
        `σ = P/A = ${n(force * 1000)} N/${n(area)} mm² = ${n(stress)} MPa`,
        `ε = σ/E = ${n(stress)}/${n(modulus * 1000)} = ${n(strain)}`,
        `δ = εL = ${n(strain)} × ${n(s.length)} = ${n(change)} mm`,
      ],
    };
  });
  const total = rows.reduce((a, r) => a + r.change, 0);
  let maxIndex = 0;
  rows.forEach((r, i) => {
    if (Math.abs(r.stress) > Math.abs(rows[maxIndex]!.stress) + 1e-12) maxIndex = i;
  });
  const maxStress = rows[maxIndex]!.stress;
  const tension = force > 0;
  const word = tension ? 'longer' : 'shorter';
  const totalLine =
    rows.length === 1
      ? `The bar gets ${n(Math.abs(total))} mm ${word}.`
      : `Total change of length: δ = ${rows.map((r) => n(r.change)).join(' + ').replace(/\+ −/g, '− ')} = ${n(total)} mm, so the bar gets ${n(Math.abs(total))} mm ${word}.`;
  const uniform = rows.every((r) => Math.abs(r.stress - maxStress) < 1e-9);
  const maxLine =
    rows.length === 1
      ? `The ${tension ? 'tensile' : 'compressive'} stress is ${n(Math.abs(maxStress))} MPa.`
      : uniform
        ? `The stress is ${n(Math.abs(maxStress))} MPa (${tension ? 'tensile' : 'compressive'}) in every segment, because they all have the same diameter.`
        : `The highest stress is ${n(Math.abs(maxStress))} MPa (${tension ? 'tensile' : 'compressive'}) in segment ${maxIndex + 1}, the thinnest one: the force is the same in every segment, so the smallest area carries the most stress.`;
  let factor: number | undefined;
  let factorLine: string | undefined;
  if (yieldStrength !== undefined) {
    factor = yieldStrength / Math.abs(maxStress);
    factorLine =
      factor >= 1
        ? `Factor of safety = yield strength/highest stress = ${n(yieldStrength)}/${n(Math.abs(maxStress))} = ${n(factor)}. The bar stays elastic, so Hooke’s law holds.`
        : `Factor of safety = yield strength/highest stress = ${n(yieldStrength)}/${n(Math.abs(maxStress))} = ${n(factor)}, which is below 1: the bar yields, so Hooke’s law no longer holds and the changes of length above are not valid.`;
  }
  return {
    input,
    rows,
    total,
    maxStress,
    maxIndex,
    factor,
    answer: `δ = ${n(total)} mm, highest stress ${n(Math.abs(maxStress))} MPa`,
    totalLine,
    maxLine,
    factorLine,
  };
}
