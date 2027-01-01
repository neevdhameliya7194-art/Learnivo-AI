/**
 * Agile release planning from velocity. A team has finished some sprints (their velocities, in
 * story points) and has a backlog in priority order. For a release in N sprints:
 *   pessimistic velocity = mean of the three slowest sprints ("worst three"),
 *   expected velocity    = mean of all sprints,
 *   optimistic velocity  = mean of the three fastest sprints
 *   (with fewer than three sprints, the slowest and the fastest one).
 * Walking the backlog in order with the running total of points:
 *   total ≤ N × pessimistic  → will be done,
 *   total ≤ N × optimistic   → might be done,
 *   otherwise                → will not be done in this release.
 * Also: sprints needed for the whole backlog at each velocity (⌈total / v⌉), and the sprint in which
 * each item is done at the expected velocity (work may carry over between sprints). Deterministic, no AI.
 */

export const REL_PLAN_LIMITS = { maxVelocities: 12, maxItems: 20, maxPoints: 100, maxSprints: 20 } as const;

export type RelPlanVerdict = 'will' | 'might' | 'wont';

export interface RelPlanInput {
  velocities: number[];
  items: { name: string; points: number }[];
  sprints: number;
}

export interface RelPlanItem {
  index: number;
  name: string;
  points: number;
  /** Running total up to and including this item. */
  total: number;
  verdict: RelPlanVerdict;
  /** Sprint in which the running total is reached at the expected velocity: ⌈total / mean⌉. */
  sprint: number;
  note: string;
}

export interface RelPlanResult {
  input: RelPlanInput;
  low: number;
  mean: number;
  high: number;
  backlog: number;
  items: RelPlanItem[];
  /** Points that will / might fit in the release: N × velocity. */
  capLow: number;
  capHigh: number;
  needLow: number;
  needMean: number;
  needHigh: number;
  answer: string;
}

export function relPlanShow(v: number): string {
  if (Math.abs(v) < 1e-9) return '0';
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseRelPlan(velText: string, itemsText: string, sprintsText: string): { values?: RelPlanInput; error?: string } {
  const L = REL_PLAN_LIMITS;
  const vt = velText.split(/[\s,]+/).filter(Boolean);
  if (!vt.length) return { error: 'Type the velocity of each finished sprint, such as 18 22 20 25.' };
  const velocities: number[] = [];
  for (const t of vt) {
    const v = Number(t);
    if (!Number.isFinite(v) || v <= 0 || v > 1000) return { error: `"${t}" is not a velocity. Use story points above 0 and at most 1000.` };
    velocities.push(v);
  }
  if (velocities.length > L.maxVelocities) return { error: `Use at most ${L.maxVelocities} past sprints.` };
  const it = itemsText.split(/[\s,]+/).filter(Boolean);
  if (!it.length) return { error: 'Type the backlog in priority order, such as Login:5 Search:8 Cart:13 (or just the points).' };
  if (it.length > L.maxItems) return { error: `Use at most ${L.maxItems} backlog items.` };
  const items: { name: string; points: number }[] = [];
  for (const [i, t] of it.entries()) {
    const m = /^(?:([^:]{1,14}):)?(\d+(?:\.\d+)?)$/.exec(t);
    if (!m) return { error: `"${t.slice(0, 16)}" should be points, or a short name, a colon and points, such as Login:5.` };
    const points = Number(m[2]);
    if (points <= 0 || points > L.maxPoints) return { error: `Item "${t.slice(0, 16)}" needs more than 0 and at most ${L.maxPoints} points.` };
    items.push({ name: m[1] ?? `#${i + 1}`, points });
  }
  const st = sprintsText.trim();
  const sprints = st ? Number(st) : NaN;
  if (!Number.isInteger(sprints) || sprints < 1 || sprints > L.maxSprints) return { error: `The release must have a whole number of sprints from 1 to ${L.maxSprints}.` };
  return { values: { velocities, items, sprints } };
}

export function relPlanVelocities(v: readonly number[]): { low: number; mean: number; high: number } {
  const sorted = [...v].sort((a, b) => a - b);
  const avg = (xs: number[]) => xs.reduce((a, b) => a + b, 0) / xs.length;
  const k = Math.min(3, sorted.length);
  const low = sorted.length < 3 ? sorted[0]! : avg(sorted.slice(0, k));
  const high = sorted.length < 3 ? sorted[sorted.length - 1]! : avg(sorted.slice(-k));
  return { low, mean: avg(sorted), high };
}

export function solveRelPlan(input: RelPlanInput): RelPlanResult {
  const { velocities, items: raw, sprints } = input;
  const show = relPlanShow;
  const { low, mean, high } = relPlanVelocities(velocities);
  const capLow = sprints * low;
  const capHigh = sprints * high;
  const eps = 1e-9;

  let total = 0;
  const items: RelPlanItem[] = raw.map((it, i) => {
    total += it.points;
    const verdict: RelPlanVerdict = total <= capLow + eps ? 'will' : total <= capHigh + eps ? 'might' : 'wont';
    const why =
      verdict === 'will'
        ? `≤ ${sprints} × ${show(low)} = ${show(capLow)}, so it will be done even at the slow pace`
        : verdict === 'might'
          ? `more than ${show(capLow)} but ≤ ${sprints} × ${show(high)} = ${show(capHigh)}, so it might be done`
          : `more than ${show(capHigh)}, so it will not fit in this release`;
    const big = it.points > mean + eps ? ` It is bigger than one sprint at ${show(mean)} points: split it.` : '';
    const sprint = Math.max(1, Math.ceil(total / mean - eps));
    const note = `Item ${i + 1}, ${it.name} (${show(it.points)} points): running total ${show(total)}; ${why}. At the expected ${show(mean)} points a sprint it is done in sprint ${sprint}.${big}`;
    return { index: i + 1, name: it.name, points: it.points, total, verdict, sprint, note };
  });
  const backlog = total;
  const need = (v: number) => Math.ceil(backlog / v - eps);
  const needLow = need(low);
  const needMean = need(mean);
  const needHigh = need(high);
  const count = (v: RelPlanVerdict) => items.filter((x) => x.verdict === v).length;
  const range = needHigh === needLow ? `${needLow} sprint${needLow === 1 ? '' : 's'}` : `${needHigh} to ${needLow} sprints`;
  const answer = `In ${sprints} sprint${sprints === 1 ? '' : 's'}: ${count('will')} item${count('will') === 1 ? '' : 's'} will be done, ${count('might')} might be, ${count('wont')} will not. Velocity ${show(low)} / ${show(mean)} / ${show(high)} points (worst three / mean / best three); the whole backlog of ${show(backlog)} points needs ${range}.`;
  return { input, low, mean, high, backlog, items, capLow, capHigh, needLow, needMean, needHigh, answer };
}
