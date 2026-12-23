/**
 * Cost of delay and WSJF (weighted shortest job first). One team does the jobs one after another.
 * A job costs its "cost of delay" for every week until it is finished. The total is smallest when
 * the jobs go in falling order of cost of delay ÷ duration. Deterministic, no AI.
 */
import { showPlate } from './plateflow';

export const DELAY_LIMITS = { maxJobs: 8 } as const;

export type DelayRule = 'typed' | 'short' | 'value' | 'wsjf';

export interface DelayJob {
  name: string;
  /** Money lost for every week without this job. */
  cost: number;
  /** Weeks of work. */
  weeks: number;
}

export interface DelayInput {
  jobs: DelayJob[];
  rule: DelayRule;
}

export interface DelayRow {
  /** Index into the jobs. */
  job: number;
  start: number;
  end: number;
  /** cost × end. */
  lost: number;
}

export interface DelayPlan {
  rule: DelayRule;
  rows: DelayRow[];
  total: number;
}

export interface DelayResult {
  input: DelayInput;
  chosen: DelayPlan;
  plans: DelayPlan[];
  best: DelayPlan;
  lines: string[];
  answer: string;
}

const s4 = showPlate;

export const DELAY_RULES: { id: DelayRule; label: string }[] = [
  { id: 'typed', label: 'As typed' },
  { id: 'short', label: 'Shortest first' },
  { id: 'value', label: 'Most costly first' },
  { id: 'wsjf', label: 'WSJF' },
];

/** Up to 6 digits, so that sums can be checked by hand. */
export const delayNum = (v: number): string => String(Number(v.toPrecision(6)));

export function parseDelay(f: { text: string; rule: string }): { values?: DelayInput; error?: string } {
  const rule = DELAY_RULES.find((r) => r.id === f.rule)?.id ?? 'wsjf';
  const rows = f.text
    .split(/[\n;]+/)
    .map((x) => x.trim())
    .filter(Boolean);
  if (rows.length < 2) return { error: 'Type at least two jobs, one on each line.' };
  if (rows.length > DELAY_LIMITS.maxJobs) return { error: `Use at most ${DELAY_LIMITS.maxJobs} jobs.` };
  const jobs: DelayJob[] = [];
  for (const row of rows) {
    const w = row.split(/[\s,]+/).filter(Boolean);
    const [name, a, b] = [w[0]!, Number(w[1]), Number(w[2])];
    if (w.length !== 3 || Number.isNaN(a) || Number.isNaN(b)) return { error: `"${row.slice(0, 24)}" is not a job. Write a name, the cost of delay for each week and the weeks of work, such as Login 8 2.` };
    if (name.length > 10) return { error: `The name "${name.slice(0, 14)}" is too long. Use at most 10 letters.` };
    if (jobs.some((j) => j.name === name)) return { error: `The name ${name} is there twice.` };
    if (!(a >= 0 && a <= 10000)) return { error: `${name}: the cost of delay must be 0 to 10000.` };
    if (!(b >= 0.1 && b <= 100)) return { error: `${name}: the work must be 0.1 to 100 weeks.` };
    jobs.push({ name, cost: a, weeks: b });
  }
  return { values: { jobs, rule } };
}

export function delayPlan(jobs: DelayJob[], order: number[], rule: DelayRule): DelayPlan {
  let t = 0;
  const rows = order.map((job) => {
    const start = t;
    t += jobs[job]!.weeks;
    return { job, start, end: t, lost: jobs[job]!.cost * t };
  });
  return { rule, rows, total: rows.reduce((a, r) => a + r.lost, 0) };
}

export function delayOrder(jobs: DelayJob[], rule: DelayRule): number[] {
  const order = jobs.map((_, i) => i);
  if (rule === 'typed') return order;
  // Equal jobs stay in the order in which they were typed.
  if (rule === 'short') return order.sort((a, b) => jobs[a]!.weeks - jobs[b]!.weeks || a - b);
  if (rule === 'value') return order.sort((a, b) => jobs[b]!.cost - jobs[a]!.cost || a - b);
  return order.sort((a, b) => jobs[b]!.cost * jobs[a]!.weeks - jobs[a]!.cost * jobs[b]!.weeks || a - b);
}

export function solveDelay(input: DelayInput): DelayResult {
  const { jobs, rule } = input;
  const plans = DELAY_RULES.map((r) => delayPlan(jobs, delayOrder(jobs, r.id), r.id));
  const chosen = plans.find((p) => p.rule === rule)!;
  const best = plans.find((p) => p.rule === 'wsjf')!;
  const names = (p: DelayPlan) => p.rows.map((r) => jobs[r.job]!.name).join(', ');
  const same = Math.abs(chosen.total - best.total) < 1e-9 * Math.max(1, best.total);
  // The first two neighbours that stand the wrong way round.
  const wrong = same ? -1 : chosen.rows.findIndex((r, i) => i > 0 && jobs[r.job]!.cost * jobs[chosen.rows[i - 1]!.job]!.weeks > jobs[chosen.rows[i - 1]!.job]!.cost * jobs[r.job]!.weeks + 1e-9);
  const [p, q] = wrong > 0 ? [jobs[chosen.rows[wrong - 1]!.job]!, jobs[chosen.rows[wrong]!.job]!] : [null, null];
  const lines = [
    `Cost of delay ÷ weeks: ${jobs.map((j) => `${j.name} ${delayNum(j.cost)} ÷ ${delayNum(j.weeks)} = ${s4(j.cost / j.weeks)}`).join('; ')}.`,
    `Each job costs its cost of delay for every week until it is finished: ${chosen.rows.map((r) => `${jobs[r.job]!.name} ${delayNum(jobs[r.job]!.cost)} × ${delayNum(r.end)} = ${delayNum(r.lost)}`).join('; ')}.`,
    `Total: ${chosen.rows.map((r) => delayNum(r.lost)).join(' + ')} = ${delayNum(chosen.total)}.`,
    p && q
      ? `Swap ${p.name} and ${q.name}: ${p.name} waits ${delayNum(q.weeks)} ${q.weeks === 1 ? 'week' : 'weeks'} longer (+${delayNum(p.cost * q.weeks)}) and ${q.name} is ready ${delayNum(p.weeks)} ${p.weeks === 1 ? 'week' : 'weeks'} sooner (−${delayNum(q.cost * p.weeks)}). That saves ${delayNum(q.cost * p.weeks - p.cost * q.weeks)}.`
      : 'Swapping any two neighbours saves nothing, so no order is cheaper.',
  ];
  const answer = same ? `${names(chosen)}: the delay costs ${delayNum(chosen.total)} in all. No order costs less.` : `${names(chosen)}: the delay costs ${delayNum(chosen.total)} in all. The best order, ${names(best)}, costs ${delayNum(best.total)}.`;
  return { input, chosen, plans, best, lines, answer };
}
