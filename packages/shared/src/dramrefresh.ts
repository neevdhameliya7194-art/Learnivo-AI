/**
 * DRAM refresh. Every row of a DRAM must be refreshed once in each refresh period, and while a row
 * is refreshed the memory cannot serve reads or writes. Burst refresh does all rows back to back
 * once a period; distributed refresh spaces them evenly, one every period ÷ rows. Either way the
 * fraction of time lost is rows × row time ÷ period. Deterministic, no AI.
 */

export const DRAM_LIMITS = { maxRows: 1048576, maxPeriodMs: 1000, maxRowNs: 100000 } as const;

export interface DramInput {
  rows: number;
  periodMs: number;
  rowNs: number;
  /** How many chips (or banks) are refreshed one after another; 1 means all at once. */
  groups: number;
}

export interface DramResult {
  input: DramInput;
  /** Total refresh time in each period, in ns. */
  busyNs: number;
  /** Percentage of time spent refreshing. */
  overhead: number;
  /** Distributed refresh: time between row refreshes, in ns. */
  intervalNs: number;
  /** Burst refresh: how long memory is unavailable at a stretch, in ns. */
  burstNs: number;
  /** Row refreshes per second. */
  perSecond: number;
  lines: string[];
  answer: string;
}

export function fmtDram(v: number): string {
  const s = String(Number(v.toPrecision(4)));
  return s === '-0' ? '0' : s.replace('-', '−');
}

/** A time in ns shown in ns, µs or ms. */
export function showDramTime(ns: number): string {
  if (ns < 1000) return `${fmtDram(ns)} ns`;
  if (ns < 1e6) return `${fmtDram(ns / 1000)} µs`;
  return `${fmtDram(ns / 1e6)} ms`;
}

function num(text: string, name: string, lo: number, hi: number, unit: string, whole = false): { v?: number; error?: string } {
  const t = text.trim().replace(/,/g, '');
  const k = /^(\d+)\s*[kK]$/.exec(t);
  const v = k ? Number(k[1]) * 1024 : /^\d+(\.\d+)?$|^\.\d+$/.test(t) ? Number(t) : NaN;
  if (!Number.isFinite(v) || v < lo || v > hi || (whole && !Number.isInteger(v))) return { error: `The ${name} must be ${whole ? 'a whole number' : 'a number'} from ${lo} to ${hi.toLocaleString('en-US')}${unit}.` };
  return { v };
}

export function parseDram(rowsText: string, periodText: string, rowText: string, groupsText: string): { values?: DramInput; error?: string } {
  const r = num(rowsText, 'number of rows', 1, DRAM_LIMITS.maxRows, ' (8K means 8192)', true);
  if (r.error) return { error: r.error };
  const p = num(periodText, 'refresh period', 0.001, DRAM_LIMITS.maxPeriodMs, ' ms');
  if (p.error) return { error: p.error };
  const t = num(rowText, 'time to refresh one row', 0.1, DRAM_LIMITS.maxRowNs, ' ns');
  if (t.error) return { error: t.error };
  const g = num(groupsText, 'number of chips refreshed one after another', 1, 64, '', true);
  if (g.error) return { error: g.error };
  const busy = r.v! * g.v! * t.v!;
  if (busy >= p.v! * 1e6) return { error: `Refreshing takes ${showDramTime(busy)}, longer than the ${fmtDram(p.v!)} ms period, so the memory could never keep its data.` };
  return { values: { rows: r.v!, periodMs: p.v!, rowNs: t.v!, groups: g.v! } };
}

export function solveDram(input: DramInput): DramResult {
  const { rows, periodMs, rowNs, groups } = input;
  const periodNs = periodMs * 1e6;
  const refreshes = rows * groups;
  const busyNs = refreshes * rowNs;
  const overhead = (busyNs / periodNs) * 100;
  const intervalNs = periodNs / refreshes;
  const burstNs = busyNs;
  const perSecond = refreshes / (periodMs / 1000);
  const g = groups > 1 ? ` × ${groups} chips` : '';
  const lines = [
    groups > 1 ? `Row refreshes per period = ${rows}${g} = ${refreshes}.` : `Row refreshes per period = ${rows}, one per row.`,
    `Time spent refreshing = ${refreshes} × ${fmtDram(rowNs)} ns = ${showDramTime(busyNs)} in every ${fmtDram(periodMs)} ms.`,
    `Overhead = ${showDramTime(busyNs)} ÷ ${fmtDram(periodMs)} ms = ${fmtDram(overhead)}%, so the memory is free ${fmtDram(100 - overhead)}% of the time.`,
    `Distributed refresh: one row every ${fmtDram(periodMs)} ms ÷ ${refreshes} = ${showDramTime(intervalNs)}; an access waits at most ${showDramTime(rowNs)}.`,
    `Burst refresh: memory unavailable for ${showDramTime(burstNs)} at a stretch, once every ${fmtDram(periodMs)} ms.`,
  ];
  const answer = `Refreshing ${refreshes} rows takes ${showDramTime(busyNs)} of every ${fmtDram(periodMs)} ms, an overhead of ${fmtDram(overhead)}%. Distributed refresh issues one row refresh every ${showDramTime(intervalNs)}; burst refresh blocks memory for ${showDramTime(burstNs)} at once.`;
  return { input, busyNs, overhead, intervalNs, burstNs, perSecond, lines, answer };
}
