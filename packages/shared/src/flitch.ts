/**
 * Flitched beam: timber with steel plates bent together about one axis, solved with the modular
 * ratio and the transformed section. Deterministic, no AI.
 */

export interface FlitchInput {
  /** Timber breadth and depth in mm. */
  b: number;
  d: number;
  /** One plate: thickness and depth in mm. */
  t: number;
  h: number;
  plates: number;
  /** Modular ratio Es ÷ Ew. */
  m: number;
  /** Safe stresses in MPa. */
  wood: number;
  steel: number;
}

export interface FlitchResult {
  input: FlitchInput;
  /** Second moments of area in mm⁴. */
  iWood: number;
  iSteel: number;
  iEqual: number;
  /** Safe moments in kN·m. */
  byWood: number;
  bySteel: number;
  safe: number;
  alone: number;
  limit: 'wood' | 'steel' | 'both';
  /** Stresses at the outer edge of each material at the safe moment, in MPa. */
  sWood: number;
  sSteel: number;
  /** Part of the moment carried by the steel. */
  share: number;
  answer: string;
}

export type FlitchFields = Record<keyof FlitchInput, string>;

export const FLITCH_EXAMPLES: { label: string; fields: FlitchFields }[] = [
  { label: 'Two side plates', fields: { b: '150', d: '300', t: '10', h: '300', plates: '2', m: '20', wood: '8', steel: '150' } },
  { label: 'Shorter plates', fields: { b: '150', d: '300', t: '10', h: '200', plates: '2', m: '20', wood: '8', steel: '150' } },
  { label: 'One plate inside', fields: { b: '100', d: '200', t: '12', h: '200', plates: '1', m: '18', wood: '7', steel: '140' } },
];

export function fmtFlitch(v: number): string {
  return String(Number(v.toPrecision(4)));
}

/** 337500000 → "337.5 × 10⁶" */
export function flitchMillion(v: number): string {
  return `${fmtFlitch(v / 1e6)} × 10⁶`;
}

export function parseFlitch(t: FlitchFields): { values?: FlitchInput; error?: string } {
  const n = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const v: FlitchInput = { b: n(t.b), d: n(t.d), t: n(t.t), h: n(t.h), plates: n(t.plates), m: n(t.m), wood: n(t.wood), steel: n(t.steel) };
  if (!(v.b >= 20 && v.b <= 1000)) return { error: 'The timber breadth is from 20 to 1000 mm.' };
  if (!(v.d >= 20 && v.d <= 2000)) return { error: 'The timber depth is from 20 to 2000 mm.' };
  if (!(v.t >= 1 && v.t <= 100)) return { error: 'The plate thickness is from 1 to 100 mm.' };
  if (!(v.h >= 10 && v.h <= v.d)) return { error: `The plate depth is from 10 mm to the timber depth, ${fmtFlitch(v.d)} mm.` };
  if (v.plates !== 1 && v.plates !== 2) return { error: 'Use 1 plate in the middle or 2 plates at the sides.' };
  if (!(v.m >= 1 && v.m <= 50)) return { error: 'The modular ratio is from 1 to 50.' };
  if (!(v.wood > 0 && v.wood <= 100)) return { error: 'The safe stress in the timber is above 0 and at most 100 MPa.' };
  if (!(v.steel > 0 && v.steel <= 1000)) return { error: 'The safe stress in the steel is above 0 and at most 1000 MPa.' };
  return { values: v };
}

export function solveFlitch(input: FlitchInput): FlitchResult {
  const { b, d, t, h, plates, m, wood, steel } = input;
  const iWood = (b * d ** 3) / 12;
  const iSteel = (plates * t * h ** 3) / 12;
  const iEqual = iWood + m * iSteel;
  const byWood = (wood * iEqual) / (d / 2) / 1e6;
  const bySteel = (steel * iEqual) / (m * (h / 2)) / 1e6;
  const safe = Math.min(byWood, bySteel);
  const alone = (wood * iWood) / (d / 2) / 1e6;
  const limit = Math.abs(byWood - bySteel) < 1e-9 * safe ? 'both' : byWood < bySteel ? 'wood' : 'steel';
  const f = fmtFlitch;
  const cause = limit === 'both' ? 'Timber and steel reach their limits together' : limit === 'wood' ? 'The timber reaches its limit first' : 'The steel reaches its limit first';
  return {
    input,
    iWood,
    iSteel,
    iEqual,
    byWood,
    bySteel,
    safe,
    alone,
    limit,
    sWood: (safe * 1e6 * (d / 2)) / iEqual,
    sSteel: (m * safe * 1e6 * (h / 2)) / iEqual,
    share: (m * iSteel) / iEqual,
    answer: `The beam safely carries a moment of ${f(safe)} kN·m, and the timber alone ${f(alone)} kN·m. ${cause}.`,
  };
}
