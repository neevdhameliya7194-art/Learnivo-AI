/**
 * Influence lines for a simply supported beam and a train of wheel loads crossing it: the reaction
 * at A, the shear and the bending moment at a section, the position of the train that makes each
 * largest, and the absolute maximum moment anywhere in the beam. Deterministic, no AI.
 */

export const INFLUENCE_LIMITS = { maxSpan: 200, maxLoads: 6, maxLoad: 10000 } as const;

export type InfluenceKind = 'reaction' | 'shear' | 'moment';

export interface InfluenceInput {
  /** Span in metres, and the section's distance from the left support A. */
  span: number;
  section: number;
  /** Loads in kN; `back` is the distance behind the leading (rightmost) load in metres. */
  loads: { p: number; back: number }[];
}

export interface InfluencePosition {
  /** Position of the leading load from A. */
  lead: number;
  value: number;
  /** Position and ordinate of every load on the beam, in the order typed; null when off the beam. */
  at: ({ x: number; y: number } | null)[];
}

export interface InfluenceResult {
  input: InfluenceInput;
  /** Largest ordinate of the moment line, a(L − a)/L. */
  peak: number;
  reaction: InfluencePosition;
  /** Largest positive and most negative shear at the section. */
  shear: InfluencePosition;
  shearNeg: InfluencePosition;
  moment: InfluencePosition;
  /** Largest moment anywhere: which load it is under, where, and its value. */
  absolute: { value: number; x: number; load: number; lead: number };
  lines: string[];
  answer: string;
}

export const showInfluence = (x: number): string => String(Number((Math.abs(x) < 1e-9 ? 0 : x).toPrecision(4))).replace('-', '−');

export function parseInfluence(f: { span: string; section: string; loads: string }): { values?: InfluenceInput; error?: string } {
  const L = INFLUENCE_LIMITS;
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s.trim()) : NaN);
  const span = num(f.span);
  const section = num(f.section);
  if (!(span > 0 && span <= L.maxSpan)) return { error: `The span must be above 0 and at most ${L.maxSpan} m.` };
  if (!(section > 0 && section < span)) return { error: `The section must be between the supports, more than 0 and less than ${showInfluence(span)} m from A.` };
  const parts = f.loads.split(/[,;\n]+/).map((s) => s.trim()).filter(Boolean);
  if (!parts.length) return { error: 'Type the loads from the front, like 40, 60 @ 3, 60 @ 5.' };
  if (parts.length > L.maxLoads) return { error: `Use at most ${L.maxLoads} loads.` };
  const loads: InfluenceInput['loads'] = [];
  for (const [i, part] of parts.entries()) {
    const [a, b, extra] = part.split('@');
    const p = num(a!);
    const back = b === undefined ? (i ? NaN : 0) : num(b);
    if (extra !== undefined || !(p > 0 && p <= L.maxLoad)) return { error: `"${part.slice(0, 16)}" is not a load. Write the kN, then @ and the metres behind the first load, like 60 @ 3.` };
    if (!i && back !== 0) return { error: 'The first load leads the train, so it needs no distance.' };
    if (Number.isNaN(back)) return { error: `Say how far ${part.slice(0, 16)} is behind the first load, like ${showInfluence(p)} @ 3.` };
    if (i && back <= loads[i - 1]!.back) return { error: 'List the loads from the front to the back, each further behind than the one before.' };
    loads.push({ p, back });
  }
  return { values: { span, section, loads } };
}

/** Ordinate of an influence line for a unit load at x; at the section itself `side` picks which shear jump value. */
export function influenceOrdinate(kind: InfluenceKind, span: number, a: number, x: number, side: 'left' | 'right' = 'right'): number {
  if (x < 0 || x > span) return 0;
  if (kind === 'reaction') return (span - x) / span;
  if (kind === 'moment') return x <= a ? (x * (span - a)) / span : (a * (span - x)) / span;
  return x < a || (x === a && side === 'left') ? -x / span : (span - x) / span;
}

function place(input: InfluenceInput, kind: InfluenceKind, lead: number, side: 'left' | 'right'): InfluencePosition {
  const { span, section, loads } = input;
  const at = loads.map((l) => {
    // Rounding keeps a load meant to stand on the section, or a support, exactly there.
    let x = lead - l.back;
    for (const mark of [0, section, span]) if (Math.abs(x - mark) < 1e-9) x = mark;
    return x < 0 || x > span ? null : { x, y: influenceOrdinate(kind, span, section, x, side) };
  });
  return { lead, at, value: loads.reduce((s, l, i) => s + (at[i] ? l.p * at[i]!.y : 0), 0) };
}

/** The effect is linear between positions where some load meets a support or the section, so only those need checking. */
function extreme(input: InfluenceInput, kind: InfluenceKind, sign: 1 | -1): InfluencePosition {
  let best: InfluencePosition | null = null;
  for (const l of input.loads)
    for (const mark of [input.section, 0, input.span])
      for (const side of ['right', 'left'] as const) {
        const p = place(input, kind, mark + l.back, side);
        if (!best || sign * p.value > sign * best.value + 1e-9) best = p;
      }
  return best!;
}

/** Bending moment at x under the loads standing where the train puts them. */
export function influenceMoment(input: InfluenceInput, lead: number, x: number): number {
  return input.loads.reduce((s, l) => s + l.p * influenceOrdinate('moment', input.span, x, lead - l.back), 0);
}

function absoluteMax(input: InfluenceInput): InfluenceResult['absolute'] {
  const { span, loads } = input;
  let best: InfluenceResult['absolute'] | null = null;
  const consider = (lead: number, k: number) => {
    const x = lead - loads[k]!.back;
    if (x < 0 || x > span) return;
    const value = influenceMoment(input, lead, x);
    if (!best || value > best.value + 1e-9) best = { value, x, load: k, lead };
  };
  for (let k = 0; k < loads.length; k++) {
    // For each group of neighbours that could be on the beam: midspan halfway between load k and the resultant.
    for (let i = 0; i <= k; i++)
      for (let j = k; j < loads.length; j++) {
        const on = loads.slice(i, j + 1);
        const total = on.reduce((s, l) => s + l.p, 0);
        const centre = on.reduce((s, l) => s + l.p * l.back, 0) / total;
        consider(span / 2 + (loads[k]!.back + centre) / 2, k);
      }
    // A load just entering or leaving can also limit how far the train may move.
    for (const l of loads) for (const mark of [0, span]) consider(mark + l.back, k);
  }
  return best!;
}

export function solveInfluence(input: InfluenceInput): InfluenceResult {
  const { span, section: a, loads } = input;
  const s = showInfluence;
  const peak = (a * (span - a)) / span;
  const reaction = extreme(input, 'reaction', 1);
  const shear = extreme(input, 'shear', 1);
  const shearNeg = extreme(input, 'shear', -1);
  const moment = extreme(input, 'moment', 1);
  const absolute = absoluteMax(input);
  const sum = (p: InfluencePosition) =>
    loads
      .map((l, i) => (p.at[i] ? `${s(l.p)} × ${p.at[i]!.y < -1e-9 ? `(${s(p.at[i]!.y)})` : s(p.at[i]!.y)}` : null))
      .filter(Boolean)
      .join(' + ');
  return {
    input,
    peak,
    reaction,
    shear,
    shearNeg,
    moment,
    absolute,
    lines: [
      `Moment line: a triangle, highest at the section, a(L − a)/L = ${s(a)} × ${s(span - a)}/${s(span)} = ${s(peak)} m.`,
      `Shear line: falls from 0 to −a/L = ${s(-a / span)} just left of the section, jumps by 1 to (L − a)/L = ${s((span - a) / span)}, then falls to 0 at B.`,
      `Largest moment at the section: ${sum(moment)} = ${s(moment.value)} kN·m.`,
      `Largest positive shear at the section: ${sum(shear)} = ${s(shear.value)} kN. Most negative: ${sum(shearNeg)} = ${s(shearNeg.value)} kN.`,
      `Largest reaction at A: ${sum(reaction)} = ${s(reaction.value)} kN.`,
      `Largest moment anywhere: ${s(absolute.value)} kN·m, ${s(absolute.x)} m from A under load ${absolute.load + 1} (${s(loads[absolute.load]!.p)} kN).`,
    ],
    answer: `At ${s(a)} m from A the train causes at most ${s(moment.value)} kN·m of moment, with the front load ${s(moment.lead)} m from A. The largest moment anywhere is ${s(absolute.value)} kN·m, ${s(absolute.x)} m from A.`,
  };
}
