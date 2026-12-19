/**
 * Cumulative flow and Little's law for a Kanban board. Two cumulative counts are recorded at the
 * end of each day, starting with day 0: items started (arrivals) and items finished (departures).
 * WIP on a day is started − finished; throughput is finished items per day over the period;
 * Little's law gives the average lead time as average WIP ÷ throughput. The lead time of each
 * item that finishes in the period is read off the chart, first in first out, as the horizontal
 * gap between the two lines. Deterministic, no AI.
 */

export const KANBAN_LIMITS = { minDays: 3, maxDays: 31, maxItems: 500 } as const;

export interface KanbanInput {
  started: number[];
  finished: number[];
}

export interface KanbanItem {
  /** Item number, counted in start order. */
  item: number;
  start: number;
  end: number;
  lead: number;
  /** Already in progress on day 0, so its real start may be earlier. */
  early: boolean;
}

export interface KanbanResult {
  input: KanbanInput;
  days: number;
  wip: number[];
  avgWip: number;
  arrivalRate: number;
  throughput: number;
  /** Little's law: average WIP ÷ throughput (Infinity when nothing finished). */
  littleLead: number;
  items: KanbanItem[];
  /** Average lead of the items finished in the period that started on day 1 or later. */
  measuredLead: number | null;
  maxWip: number;
  maxWipDay: number;
  /** 'growing' when work arrives faster than it finishes, by more than 10%. */
  trend: 'growing' | 'shrinking' | 'steady';
  lines: string[];
  answer: string;
}

export function fmtKanban(v: number): string {
  if (!Number.isFinite(v)) return '∞';
  const s = String(Number(v.toPrecision(4)));
  return s === '-0' ? '0' : s.replace('-', '−');
}

function parseCounts(text: string, name: string): { xs?: number[]; error?: string } {
  const toks = text.split(/[\s,;]+/).filter(Boolean);
  if (toks.length < KANBAN_LIMITS.minDays || toks.length > KANBAN_LIMITS.maxDays) return { error: `Give ${KANBAN_LIMITS.minDays} to ${KANBAN_LIMITS.maxDays} daily counts for ${name}, starting with day 0.` };
  const xs: number[] = [];
  for (const [i, t] of toks.entries()) {
    if (!/^\d+$/.test(t) || Number(t) > KANBAN_LIMITS.maxItems) return { error: `"${t}" in ${name} is not a count. Use whole numbers from 0 to ${KANBAN_LIMITS.maxItems}.` };
    const v = Number(t);
    if (i > 0 && v < xs[i - 1]!) return { error: `${name[0]!.toUpperCase()}${name.slice(1)} are running totals, so they cannot fall: day ${i} has ${v} after ${xs[i - 1]}.` };
    xs.push(v);
  }
  return { xs };
}

export function parseKanban(startedText: string, finishedText: string): { values?: KanbanInput; error?: string } {
  const a = parseCounts(startedText, 'items started');
  if (a.error) return { error: a.error };
  const d = parseCounts(finishedText, 'items finished');
  if (d.error) return { error: d.error };
  if (a.xs!.length !== d.xs!.length) return { error: `Give the same number of days for both lines (${a.xs!.length} started, ${d.xs!.length} finished).` };
  const bad = d.xs!.findIndex((v, i) => v > a.xs![i]!);
  if (bad >= 0) return { error: `On day ${bad}, ${d.xs![bad]} finished but only ${a.xs![bad]} started. An item must start before it finishes.` };
  return { values: { started: a.xs!, finished: d.xs! } };
}

export function solveKanban(input: KanbanInput): KanbanResult {
  const { started: A, finished: D } = input;
  const n = A.length;
  const days = n - 1;
  const wip = A.map((a, i) => a - D[i]!);
  const avgWip = wip.reduce((s, v) => s + v, 0) / n;
  const arrivalRate = (A[days]! - A[0]!) / days;
  const throughput = (D[days]! - D[0]!) / days;
  const littleLead = throughput > 0 ? avgWip / throughput : Infinity;
  // First in, first out: item k starts on the first day A reaches k and ends on the first day D reaches k.
  const first = (xs: number[], k: number) => xs.findIndex((v) => v >= k);
  const items: KanbanItem[] = [];
  for (let k = D[0]! + 1; k <= D[days]!; k++) {
    const start = Math.max(0, first(A, k));
    const end = first(D, k);
    items.push({ item: k, start, end, lead: end - start, early: k <= A[0]! });
  }
  const fresh = items.filter((x) => !x.early);
  const measuredLead = fresh.length ? fresh.reduce((s, x) => s + x.lead, 0) / fresh.length : null;
  const maxWip = Math.max(...wip);
  const maxWipDay = wip.indexOf(maxWip);
  const trend = arrivalRate > throughput * 1.1 && arrivalRate - throughput > 0.05 ? 'growing' : throughput > arrivalRate * 1.1 && throughput - arrivalRate > 0.05 ? 'shrinking' : 'steady';
  const f = fmtKanban;
  const per = (v: number) => `${f(v)} item${v === 1 ? '' : 's'}/day`;
  const lines = [
    `WIP each day = started − finished: ${wip.join(', ')}.`,
    `Average WIP L = (${wip.join(' + ')}) ÷ ${n} = ${f(avgWip)} items.`,
    `Throughput λ = (${D[days]} − ${D[0]}) ÷ ${days} days = ${per(throughput)}; arrivals (${A[days]} − ${A[0]}) ÷ ${days} = ${per(arrivalRate)}.`,
    throughput > 0 ? `Little's law: lead time W = L ÷ λ = ${f(avgWip)} ÷ ${f(throughput)} = ${f(littleLead)} days.` : 'Nothing finished in the period, so the throughput is 0 and Little\'s law gives no finite lead time.',
    measuredLead === null ? 'No item both started and finished inside the period, so no lead time can be read off the chart.' : `Read off the chart (first in, first out): ${fresh.length} item${fresh.length === 1 ? '' : 's'} started and finished in the period, average lead ${f(measuredLead)} days.`,
  ];
  const trendText = trend === 'growing' ? 'Work is arriving faster than it finishes, so WIP and lead times will keep growing: limit WIP or stop starting.' : trend === 'shrinking' ? 'Work finishes faster than it arrives, so WIP is draining.' : 'Arrivals and departures roughly balance, so the board is stable.';
  const answer =
    throughput > 0
      ? `Average WIP ${f(avgWip)} items and throughput ${per(throughput)} give an average lead time of ${f(littleLead)} days by Little's law. ${trendText}`
      : `Nothing finished, so the throughput is 0 and the lead time cannot be estimated. ${trendText}`;
  return { input, days, wip, avgWip, arrivalRate, throughput, littleLead, items, measuredLead, maxWip, maxWipDay, trend, lines, answer };
}
