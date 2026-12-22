/**
 * Metastability in a synchroniser: the mean time between failures (MTBF) of a chain of flip-flops
 * that samples an asynchronous input, MTBF = e^(t/τ) / (T₀ · f_clk · f_data). Worked in logarithms,
 * since the answers run from microseconds to far past the age of the universe. No AI.
 */

export const METASTAB_LIMITS = { maxStages: 6, maxMhz: 10000, maxPs: 100000 } as const;

export interface MetastabInput {
  /** Clock and data-change rates in MHz. */
  clock: number;
  data: number;
  /** Time constant τ, window T₀ and setup time, all in picoseconds. */
  tau: number;
  window: number;
  setup: number;
  stages: number;
  /** MTBF wanted, in years. */
  target: number;
}

export interface MetastabResult {
  input: MetastabInput;
  period: number;
  /** Settling time each extra flip-flop adds, in ps. */
  slack: number;
  /** log₁₀ of the MTBF in seconds with 1, 2, … flip-flops. */
  logs: number[];
  log: number;
  /** Fewest flip-flops that reach the target, or null when maxStages is not enough. */
  needed: number | null;
  /** Samples a second that catch the input changing. */
  events: number;
  lines: string[];
  answer: string;
}

export const YEAR_SECONDS = 365.25 * 24 * 3600;
const SUP = '⁰¹²³⁴⁵⁶⁷⁸⁹';
const sup = (n: number) => `${n < 0 ? '⁻' : ''}${[...String(Math.abs(n))].map((d) => SUP[Number(d)]).join('')}`;

export const showMetastab = (x: number): string => String(Number(x.toPrecision(4))).replace('-', '−');

/** A number given by its log₁₀, to 3 figures: plain when it is small, m × 10ⁿ when it is not. */
export function showFromLog(log: number): string {
  let e = Math.floor(log);
  let m = Number((10 ** (log - e)).toPrecision(3));
  if (m >= 10) [m, e] = [m / 10, e + 1];
  if (e >= -2 && e < 5) return String(Number((m * 10 ** e).toPrecision(3)));
  return `${m} × 10${sup(e)}`;
}

/** A time given by the log₁₀ of its seconds, in a readable unit. */
export function showTimeFromLog(log: number): string {
  const units: [string, number][] = [['year', YEAR_SECONDS], ['day', 86400], ['hour', 3600], ['minute', 60], ['second', 1], ['millisecond', 1e-3], ['microsecond', 1e-6], ['nanosecond', 1e-9]];
  const [name, size] = units.find(([, s]) => log >= Math.log10(s)) ?? units[units.length - 1]!;
  const n = showFromLog(log - Math.log10(size));
  return `${n} ${name}${n === '1' ? '' : 's'}`;
}

export function parseMetastab(f: { clock: string; data: string; tau: string; window: string; setup: string; stages: string; target: string }): { values?: MetastabInput; error?: string } {
  const L = METASTAB_LIMITS;
  const num = (s: string) => (/^(\d+\.?\d*|\.\d+)$/.test(s.trim()) ? Number(s) : NaN);
  const [clock, data, tau, window, setup, stages, target] = [f.clock, f.data, f.tau, f.window, f.setup, f.stages, f.target].map(num) as [number, number, number, number, number, number, number];
  if (!(clock > 0 && clock <= L.maxMhz)) return { error: `The clock must be above 0 and at most ${L.maxMhz} MHz.` };
  if (!(data > 0 && data <= L.maxMhz)) return { error: `The data rate must be above 0 and at most ${L.maxMhz} MHz.` };
  if (!(tau >= 1 && tau <= L.maxPs)) return { error: `τ must be from 1 to ${L.maxPs} ps.` };
  if (!(window > 0 && window <= L.maxPs)) return { error: `T₀ must be above 0 and at most ${L.maxPs} ps.` };
  const period = 1e6 / clock;
  if (!(setup >= 0 && setup < period)) return { error: `The setup time must be from 0 to less than one clock period, ${showMetastab(period)} ps.` };
  if (!(Number.isInteger(stages) && stages >= 1 && stages <= L.maxStages)) return { error: `Use 1 to ${L.maxStages} flip-flops.` };
  if (!(target > 0 && target <= 1e12)) return { error: 'The wanted MTBF must be above 0 and at most 1000000000000 years.' };
  return { values: { clock, data, tau, window, setup, stages, target } };
}

export function solveMetastab(input: MetastabInput): MetastabResult {
  const { clock, data, tau, window, setup, stages, target } = input;
  const s = showMetastab;
  const period = 1e6 / clock;
  const slack = period - setup;
  // T₀ in seconds times the two rates in hertz.
  const events = window * 1e-12 * clock * 1e6 * data * 1e6;
  const logs = Array.from({ length: METASTAB_LIMITS.maxStages }, (_, i) => ((i * slack) / tau) * Math.LOG10E - Math.log10(events));
  const log = logs[stages - 1]!;
  const goal = Math.log10(target * YEAR_SECONDS);
  const found = logs.findIndex((l) => l >= goal);
  const needed = found < 0 ? null : found + 1;
  const wait = (stages - 1) * slack;
  return {
    input,
    period,
    slack,
    logs,
    log,
    needed,
    events,
    lines: [
      `Clock period = 1/${s(clock)} MHz = ${s(period)} ps. Each extra flip-flop gives ${s(period)} − ${s(setup)} = ${s(slack)} ps to settle.`,
      `The input changes inside the window T₀ this often: T₀ · f_clk · f_data = ${s(window)} ps × ${s(clock)} MHz × ${s(data)} MHz = ${showFromLog(Math.log10(events))} times a second.`,
      stages === 1 ? 'With one flip-flop the output is used at once, so nothing has time to settle: e⁰ = 1.' : `With ${stages} flip-flops, t = ${stages - 1} × ${s(slack)} = ${s(wait)} ps, and e^(t/τ) = e^${s(wait / tau)} = ${showFromLog((wait / tau) * Math.LOG10E)}.`,
      `MTBF = ${showFromLog((wait / tau) * Math.LOG10E)} / ${showFromLog(Math.log10(events))} = ${showFromLog(log)} s, or ${showTimeFromLog(log)}.`,
      needed === null ? `Even ${METASTAB_LIMITS.maxStages} flip-flops do not reach ${s(target)} year${target === 1 ? '' : 's'}. Slow the clock or use a flip-flop with a smaller τ.` : `To reach ${s(target)} year${target === 1 ? '' : 's'}, ${needed} flip-flop${needed === 1 ? ' is' : 's are'} enough.`,
    ],
    answer: `With ${stages} flip-flop${stages === 1 ? '' : 's'}, a metastable value gets through about once every ${showTimeFromLog(log)}. ${log >= goal ? `That meets the wanted ${s(target)} year${target === 1 ? '' : 's'}.` : needed === null ? 'That misses the target.' : `That misses the target: use ${needed}.`}`,
  };
}
