/**
 * Reinforced concrete beam with steel on the tension side only, by the limit state
 * method of IS 456: neutral axis, moment the section can carry, whether the steel or the
 * concrete gives way first, and the steel needed for a design moment. Deterministic, no AI.
 */

export interface RcbeamInput {
  /** Width and effective depth in mm. */
  b: number;
  d: number;
  bars: number;
  /** Bar diameter in mm. */
  dia: number;
  /** Characteristic strengths in N/mm². */
  fck: number;
  fy: number;
  /** Design (factored) moment in kN·m. */
  need: number;
}

export interface RcbeamResult {
  input: RcbeamInput;
  /** Steel area in mm². */
  steel: number;
  /** Neutral axis from force balance with yielding steel, and its limit, in mm. */
  axis: number;
  limit: number;
  /** Depth used for the moment: never more than the limit. */
  used: number;
  kind: 'under' | 'over' | 'balanced';
  /** Moments in kN·m. */
  moment: number;
  most: number;
  least: number;
  /** Steel area needed for the design moment, or null when it needs a bigger section. */
  wanted: number | null;
  /** Compression = tension in kN. */
  force: number;
  lever: number;
  enough: boolean;
  answer: string;
}

export type RcbeamFields = Record<keyof RcbeamInput, string>;

export const RCBEAM_EXAMPLES: { label: string; fields: RcbeamFields }[] = [
  { label: 'Room beam', fields: { b: '230', d: '450', bars: '3', dia: '16', fck: '20', fy: '415', need: '80' } },
  { label: 'Too much steel', fields: { b: '230', d: '450', bars: '4', dia: '25', fck: '20', fy: '415', need: '120' } },
  { label: 'Stronger concrete', fields: { b: '230', d: '450', bars: '4', dia: '25', fck: '40', fy: '415', need: '120' } },
  { label: 'Too little steel', fields: { b: '300', d: '600', bars: '2', dia: '12', fck: '25', fy: '500', need: '50' } },
];

export function fmtRcbeam(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Largest neutral axis ÷ effective depth allowed: concrete strain 0.0035, steel strain 0.002 + 0.87·fy ÷ Es. */
export function rcbeamLimit(fy: number): number {
  return 0.0035 / (0.0055 + (0.87 * fy) / 200000);
}

export function parseRcbeam(t: RcbeamFields): { values?: RcbeamInput; error?: string } {
  const n = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const v: RcbeamInput = { b: n(t.b), d: n(t.d), bars: n(t.bars), dia: n(t.dia), fck: n(t.fck), fy: n(t.fy), need: n(t.need) };
  if (!(v.b >= 100 && v.b <= 2000)) return { error: 'The width is from 100 to 2000 mm.' };
  if (!(v.d >= 100 && v.d <= 3000)) return { error: 'The effective depth is from 100 to 3000 mm.' };
  if (!(Number.isInteger(v.bars) && v.bars >= 1 && v.bars <= 20)) return { error: 'Use 1 to 20 bars (a whole number).' };
  if (!(v.dia >= 6 && v.dia <= 40)) return { error: 'The bar diameter is from 6 to 40 mm.' };
  if (!(v.fck >= 15 && v.fck <= 60)) return { error: 'The concrete grade is from 15 to 60 N/mm².' };
  if (![250, 415, 500].includes(v.fy)) return { error: 'The steel grade is 250, 415 or 500 N/mm².' };
  if (!(v.need > 0 && v.need <= 100000)) return { error: 'The design moment is above 0 and at most 100000 kN·m.' };
  if (v.bars * v.dia > v.b) return { error: 'These bars do not fit in one row across the width.' };
  return { values: v };
}

/** Moment in kN·m for a steel area that yields, at most the balanced area. */
export function rcbeamMoment(v: Pick<RcbeamInput, 'b' | 'd' | 'fck' | 'fy'>, steel: number): number {
  const axis = Math.min((0.87 * v.fy * steel) / (0.36 * v.fck * v.b), rcbeamLimit(v.fy) * v.d);
  return (0.36 * v.fck * v.b * axis * (v.d - 0.42 * axis)) / 1e6;
}

export function solveRcbeam(input: RcbeamInput): RcbeamResult {
  const { b, d, bars, dia, fck, fy, need } = input;
  const f = fmtRcbeam;
  const steel = (bars * Math.PI * dia * dia) / 4;
  const axis = (0.87 * fy * steel) / (0.36 * fck * b);
  const limit = rcbeamLimit(fy) * d;
  const kind = Math.abs(axis - limit) < 1e-6 * d ? 'balanced' : axis < limit ? 'under' : 'over';
  const used = Math.min(axis, limit);
  const lever = d - 0.42 * used;
  const force = (0.36 * fck * b * used) / 1000;
  const moment = (force * lever) / 1000;
  const most = (0.36 * fck * b * limit * (d - 0.42 * limit)) / 1e6;
  // 0.36·fck·b·x·(d − 0.42·x) = need, smaller root.
  const k = 0.36 * fck * b;
  const wantedAxis = need <= most ? (d - Math.sqrt(d * d - (4 * 0.42 * need * 1e6) / k)) / (2 * 0.42) : null;
  const enough = moment >= need;
  const least = (0.85 * b * d) / fy;
  const how = steel < least ? 'There is less steel than the code allows, so it could snap as soon as the concrete cracks.' : kind === 'over' ? 'There is more steel than the code lets it use: the concrete would crush before the steel yields.' : kind === 'under' ? 'The steel yields first, so the beam warns before it fails.' : 'Steel and concrete reach their limits together.';
  return {
    input,
    steel,
    axis,
    limit,
    used,
    kind,
    moment,
    most,
    least,
    wanted: wantedAxis === null ? null : (k * wantedAxis) / (0.87 * fy),
    force,
    lever,
    enough,
    answer: `The beam can carry ${f(moment)} kN·m, which is ${enough ? 'enough' : 'not enough'} for ${f(need)} kN·m. ${how}`,
  };
}
