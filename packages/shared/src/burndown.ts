/**
 * Sprint burndown (Scrum): the ideal line from the committed story points to zero over the sprint,
 * the work actually left at the end of each day, how far ahead or behind the team is, the average
 * burn rate so far, the day the sprint will finish at that rate, and the rate needed to finish on
 * time. Rises in the remaining work (scope added or re-estimated) are flagged. Deterministic, no AI.
 */

export interface BurndownInput {
  /** Story points committed at the start. */
  points: number;
  /** Working days in the sprint. */
  days: number;
  /** Points left at the end of day 1, 2, … (as many days as have passed). */
  remaining: number[];
}

export interface BurndownDay {
  day: number;
  ideal: number;
  remaining: number;
  /** Ideal − remaining: positive means ahead. */
  diff: number;
  /** Points burned that day (negative if work was added). */
  burned: number;
}

export interface BurndownResult {
  input: BurndownInput;
  rows: BurndownDay[];
  /** Points per day so far ((points − left) ÷ days passed). */
  rate: number;
  /** Projected finishing day at that rate (null if nothing burned yet). */
  finishDay: number | null;
  /** Points per day needed from now to finish on the last day (null when the sprint is over). */
  needed: number | null;
  /** Days on which the remaining work went up. */
  rises: number[];
  status: 'done' | 'ahead' | 'on track' | 'behind';
  lines: string[];
  answer: string;
}

export const BURNDOWN_LIMITS = { maxPoints: 10000, maxDays: 30 } as const;

const s4 = (x: number) => (Math.abs(x) < 5e-10 ? '0' : String(Number(x.toPrecision(4))).replace('-', '−'));
export const showBurndown = s4;

function num(t: string): number {
  const x = t.trim().replace(/−/g, '-');
  return x === '' ? NaN : Number(x);
}

export function parseBurndown(points: string, days: string, remaining: string): { values?: BurndownInput; error?: string } {
  const p = num(points);
  if (!Number.isFinite(p) || p <= 0 || p > BURNDOWN_LIMITS.maxPoints) return { error: `Type the committed story points (above 0, up to ${BURNDOWN_LIMITS.maxPoints}).` };
  const d = num(days);
  if (!Number.isInteger(d) || d < 2 || d > BURNDOWN_LIMITS.maxDays) return { error: `The sprint must be a whole number of days from 2 to ${BURNDOWN_LIMITS.maxDays}.` };
  const parts = remaining.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type the points left at the end of each day so far, such as 36 30 27.' };
  if (parts.length > d) return { error: `There are ${parts.length} daily values but the sprint has only ${d} days.` };
  const left: number[] = [];
  for (const [i, t] of parts.entries()) {
    const x = num(t);
    if (!Number.isFinite(x) || x < 0 || x > BURNDOWN_LIMITS.maxPoints) return { error: `Day ${i + 1}: "${t}" is not a number of points left (0 or more).` };
    left.push(x);
  }
  return { values: { points: p, days: d, remaining: left } };
}

export function solveBurndown(input: BurndownInput): BurndownResult {
  const { points, days, remaining } = input;
  const k = remaining.length;
  const rows: BurndownDay[] = remaining.map((left, i) => {
    const day = i + 1;
    const ideal = points * (1 - day / days);
    const before = i === 0 ? points : remaining[i - 1]!;
    return { day, ideal, remaining: left, diff: ideal - left, burned: before - left };
  });
  const last = rows[k - 1]!;
  const rate = (points - last.remaining) / k;
  const finishDay = last.remaining === 0 ? last.day : rate > 0 ? k + last.remaining / rate : null;
  const needed = k < days ? last.remaining / (days - k) : null;
  const rises = rows.filter((r) => r.burned < 0).map((r) => r.day);
  const tol = 1e-9 + points * 1e-9;
  const status: BurndownResult['status'] = last.remaining === 0 ? 'done' : last.diff > tol ? 'ahead' : last.diff < -tol ? 'behind' : 'on track';
  const idealRate = points / days;
  const lines = [
    `Ideal burn = ${s4(points)} points ÷ ${days} days = ${s4(idealRate)} points a day; ideal left after day ${k} = ${s4(last.ideal)}`,
    `Actually left after day ${k}: ${s4(last.remaining)}, so the team is ${status === 'done' ? 'finished' : last.diff >= 0 ? `${s4(last.diff)} points ahead` : `${s4(-last.diff)} points behind`}`,
    `Average burn so far = (${s4(points)} − ${s4(last.remaining)}) ÷ ${k} = ${s4(rate)} points a day`,
    finishDay === null ? 'Nothing has been burned yet, so no finishing day can be projected' : last.remaining === 0 ? `All work was done by day ${last.day}` : `At that rate the last points go on day ${s4(finishDay)} (${s4(last.remaining)} ÷ ${s4(rate)} = ${s4(last.remaining / rate)} more days)${finishDay > days + 1e-9 ? `, after the sprint ends on day ${days}` : ''}`,
    needed === null ? (last.remaining === 0 ? 'The sprint is over and every point was finished' : `The sprint is over: ${s4(last.remaining)} points were not finished`) : `To finish on day ${days}, the team needs ${s4(needed)} points a day for the last ${days - k} day${days - k === 1 ? '' : 's'}`,
  ];
  if (rises.length) lines.push(`Work left went up on day ${rises.join(', ')}: scope was added or tasks re-estimated, which the ideal line does not show`);
  let answer: string;
  if (status === 'done') answer = `Done on day ${last.day} of ${days}.`;
  else if (needed === null) answer = `The sprint ended with ${s4(last.remaining)} of ${s4(points)} points not done.`;
  else answer = `Day ${k} of ${days}: ${s4(last.remaining)} points left against ${s4(last.ideal)} ideal, ${status === 'ahead' ? `${s4(last.diff)} ahead` : status === 'behind' ? `${s4(-last.diff)} behind` : 'on track'}; ${finishDay === null ? 'no burn yet' : `on pace to finish on day ${s4(finishDay)}`}.`;
  return { input, rows, rate, finishDay, needed, rises, status, lines, answer };
}
