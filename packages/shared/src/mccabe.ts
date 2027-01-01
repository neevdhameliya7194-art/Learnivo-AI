/**
 * McCabe–Thiele method for a two-part mixture with constant relative volatility:
 * equilibrium curve, feed line, the two operating lines, the ideal stages stepped off
 * from the top, the smallest reflux and the fewest stages (Fenske). Deterministic, no AI.
 */

export interface MccabeInput {
  /** Relative volatility α. */
  alpha: number;
  /** Mole fractions of the lighter part in feed, top product and bottom product. */
  feed: number;
  top: number;
  bottom: number;
  /** Liquid share of the feed: 1 = boiling liquid, 0 = vapour ready to condense. */
  q: number;
  /** Reflux ratio L ÷ D. */
  reflux: number;
}

export interface MccabeStage {
  stage: number;
  /** Vapour leaving and liquid leaving the stage. */
  y: number;
  x: number;
  /** Vapour rising from the stage below, on the operating line at x. */
  below: number;
  part: 'top' | 'bottom';
  note: string;
}

export interface MccabeResult {
  input: MccabeInput;
  /** Where the feed line meets the equilibrium curve. */
  pinch: { x: number; y: number };
  /** Where the two operating lines meet. */
  cross: { x: number; y: number };
  minReflux: number;
  /** Fewest stages, at total reflux. */
  minStages: number;
  stages: MccabeStage[];
  /** Stages with the last one counted as a fraction. */
  exact: number;
  feedStage: number;
  /** Top product as a share of the feed. */
  topShare: number;
  answer: string;
}

export type MccabeFields = Record<keyof MccabeInput, string>;

export const MCCABE_MAX_STAGES = 40;

export const MCCABE_EXAMPLES: { label: string; fields: MccabeFields }[] = [
  { label: 'Benzene and toluene', fields: { alpha: '2.5', feed: '0.5', top: '0.95', bottom: '0.05', q: '1', reflux: '2' } },
  { label: 'Close to the limit', fields: { alpha: '2.5', feed: '0.5', top: '0.95', bottom: '0.05', q: '1', reflux: '1.15' } },
  { label: 'Vapour feed', fields: { alpha: '2.5', feed: '0.5', top: '0.95', bottom: '0.05', q: '0', reflux: '3' } },
  { label: 'Hard to separate', fields: { alpha: '1.5', feed: '0.4', top: '0.9', bottom: '0.1', q: '1', reflux: '5' } },
];

export function fmtMccabe(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

/** Vapour in equilibrium with a liquid x. */
export function mccabeVapour(alpha: number, x: number): number {
  return (alpha * x) / (1 + (alpha - 1) * x);
}

/** Liquid in equilibrium with a vapour y. */
export function mccabeLiquid(alpha: number, y: number): number {
  return y / (alpha - (alpha - 1) * y);
}

function mccabePinch(alpha: number, feed: number, q: number): { x: number; y: number } {
  // (q − 1)·y = q·x − feed has exactly one point on the curve between 0 and 1.
  let lo = 0;
  let hi = 1;
  for (let i = 0; i < 100; i++) {
    const m = (lo + hi) / 2;
    if (q * m - feed - (q - 1) * mccabeVapour(alpha, m) < 0) lo = m;
    else hi = m;
  }
  const x = (lo + hi) / 2;
  return { x, y: mccabeVapour(alpha, x) };
}

export function mccabeMinReflux(alpha: number, feed: number, top: number, q: number): number {
  const p = mccabePinch(alpha, feed, q);
  return Math.max(0, (top - p.y) / (p.y - p.x));
}

function mccabeCross(v: MccabeInput): { x: number; y: number } {
  const x = (v.feed * (v.reflux + 1) + v.top * (v.q - 1)) / (v.reflux + v.q);
  return { x, y: (v.reflux * x + v.top) / (v.reflux + 1) };
}

/** Steps off the stages from the top; stops at the bottom product or at the limit. */
function mccabeSteps(v: MccabeInput): Omit<MccabeStage, 'note'>[] {
  const cross = mccabeCross(v);
  const out: Omit<MccabeStage, 'note'>[] = [];
  let y = v.top;
  while (out.length <= MCCABE_MAX_STAGES) {
    const x = mccabeLiquid(v.alpha, y);
    const part = x > cross.x ? 'top' : 'bottom';
    const below = part === 'top' ? (v.reflux * x + v.top) / (v.reflux + 1) : v.bottom + ((x - v.bottom) * (cross.y - v.bottom)) / (cross.x - v.bottom);
    out.push({ stage: out.length + 1, y, x, below, part });
    if (x <= v.bottom + 1e-12) break;
    y = below;
  }
  return out;
}

export function parseMccabe(t: MccabeFields): { values?: MccabeInput; error?: string } {
  const n = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const v: MccabeInput = { alpha: n(t.alpha), feed: n(t.feed), top: n(t.top), bottom: n(t.bottom), q: n(t.q), reflux: n(t.reflux) };
  if (!(v.alpha >= 1.1 && v.alpha <= 20)) return { error: 'The relative volatility is from 1.1 to 20.' };
  if (!(v.top > 0 && v.top <= 0.999)) return { error: 'The top product is a mole fraction up to 0.999.' };
  if (!(v.bottom >= 0.001 && v.bottom < 1)) return { error: 'The bottom product is a mole fraction of 0.001 or more.' };
  if (!(v.feed > v.bottom && v.feed < v.top)) return { error: 'The feed must lie between the bottom and the top product.' };
  if (!(v.q >= 0 && v.q <= 1.5)) return { error: 'The feed quality q is from 0 (vapour) to 1.5 (cold liquid).' };
  if (!(v.reflux > 0 && v.reflux <= 100)) return { error: 'The reflux ratio is above 0 and at most 100.' };
  const least = mccabeMinReflux(v.alpha, v.feed, v.top, v.q);
  if (v.reflux <= least * (1 + 1e-9)) return { error: `The reflux ratio must be more than the smallest possible one, ${fmtMccabe(least)}.` };
  const cross = mccabeCross(v);
  if (!(cross.x > v.bottom && cross.x < v.top)) return { error: 'With this feed the two operating lines do not meet between the products. Change q or the products.' };
  if (mccabeSteps(v).length > MCCABE_MAX_STAGES) return { error: `This needs more than ${MCCABE_MAX_STAGES} stages. Raise the reflux ratio or ask for less pure products.` };
  return { values: v };
}

export function solveMccabe(input: MccabeInput): MccabeResult {
  const { alpha, feed, top, bottom, q } = input;
  const f = fmtMccabe;
  const raw = mccabeSteps(input);
  const feedStage = raw.findIndex((s) => s.part === 'bottom') + 1;
  const stages = raw.map((s, i): MccabeStage => {
    const last = i === raw.length - 1;
    const head = `Vapour ${f(s.y)} leaves stage ${s.stage}. Go across to the curve: the liquid leaving it is ${f(s.x)}.`;
    const tail = last ? ` That is ${s.x < bottom - 1e-9 ? 'below' : 'equal to'} ${f(bottom)}, so this is the last stage.` : ` Go down to the ${s.part} line: ${f(s.below)}.${s.stage === feedStage ? ' The feed enters here, so the lines change.' : ''}`;
    return { ...s, note: head + tail };
  });
  const end = stages.at(-1)!;
  const before = stages.length > 1 ? stages.at(-2)!.x : top;
  const minReflux = mccabeMinReflux(alpha, feed, top, q);
  return {
    input,
    pinch: mccabePinch(alpha, feed, q),
    cross: mccabeCross(input),
    minReflux,
    minStages: Math.log((top / (1 - top)) * ((1 - bottom) / bottom)) / Math.log(alpha),
    stages,
    exact: stages.length - 1 + (before - bottom) / (before - end.x),
    feedStage,
    topShare: (feed - bottom) / (top - bottom),
    answer: `${stages.length} ideal ${stages.length === 1 ? 'stage' : 'stages'}, counting the reboiler, with the feed on stage ${feedStage}. The smallest possible reflux ratio is ${f(minReflux)}.`,
  };
}

/** Stages needed at several multiples of the smallest reflux; null when over the limit. */
export function mccabeTrade(input: MccabeInput): { times: number; reflux: number; stages: number | null }[] {
  const least = mccabeMinReflux(input.alpha, input.feed, input.top, input.q);
  if (least <= 0) return [];
  return [1.05, 1.2, 1.5, 2, 4].map((times) => {
    const v = { ...input, reflux: least * times };
    const cross = mccabeCross(v);
    const n = cross.x > v.bottom && cross.x < v.top ? mccabeSteps(v).length : Infinity;
    return { times, reflux: v.reflux, stages: n > MCCABE_MAX_STAGES ? null : n };
  });
}
