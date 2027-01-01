/**
 * Speedup on N processors.
 *   Amdahl (fixed job):     S = 1 / ((1 − p) + p / N), never more than 1 / (1 − p)
 *   Gustafson (scaled job): S = (1 − p) + p × N
 *   efficiency = S / N
 * p is the part of the run time that can be shared out between processors.
 * Deterministic, no AI.
 */

export const MULTICORE_LIMITS = { maxProcessors: 1024 } as const;

export interface MulticoreInput {
  /** Parallel part of the work, 0 to 1. */
  parallel: number;
  processors: number;
}

export interface MulticoreRow {
  processors: number;
  amdahl: number;
  gustafson: number;
}

export interface MulticoreResult {
  input: MulticoreInput;
  serial: number;
  amdahl: number;
  /** Amdahl speedup divided by the number of processors. */
  efficiency: number;
  /** 1 / serial part; Infinity when nothing is serial. */
  limit: number;
  gustafson: number;
  /** Processors at which Amdahl's speedup is half its limit: p / (1 − p). Undefined when p is 0 or 1. */
  halfAt?: number;
  /** Speedups at 1, 2, 4, … 1024 processors. */
  table: MulticoreRow[];
  steps: string[];
  answer: string;
}

const show = (v: number) => (Number.isInteger(v) ? String(v) : String(Number(v.toPrecision(4)))).replace('-', '−');
const AMOUNT = /^(\d+\.?\d*|\.\d+)$/;

/** Amdahl's law: the job stays the same size. */
export function multicoreAmdahl(parallel: number, processors: number): number {
  return 1 / (1 - parallel + parallel / processors);
}

/** Gustafson's law: the job grows to fill the same time on the bigger machine. */
export function multicoreGustafson(parallel: number, processors: number): number {
  return 1 - parallel + parallel * processors;
}

export function parseMulticore(percentText: string, processorsText: string): { values?: MulticoreInput; error?: string } {
  const pt = percentText.trim().replace(/%$/, '').trim();
  if (!AMOUNT.test(pt) || Number(pt) > 100) return { error: 'Type the parallel part as a percentage from 0 to 100, such as 90.' };
  const nt = processorsText.trim();
  if (!/^\d+$/.test(nt) || Number(nt) < 1 || Number(nt) > MULTICORE_LIMITS.maxProcessors) return { error: `Type the number of processors as a whole number from 1 to ${MULTICORE_LIMITS.maxProcessors}.` };
  return { values: { parallel: Number(pt) / 100, processors: Number(nt) } };
}

export function solveMulticore(input: MulticoreInput): MulticoreResult {
  const { parallel: p, processors: n } = input;
  const serial = 1 - p;
  const amdahl = multicoreAmdahl(p, n);
  const efficiency = amdahl / n;
  const limit = serial > 0 ? 1 / serial : Infinity;
  const gustafson = multicoreGustafson(p, n);
  const halfAt = p > 0 && p < 1 ? p / serial : undefined;

  const table: MulticoreRow[] = [];
  for (let k = 1; k <= MULTICORE_LIMITS.maxProcessors; k *= 2) table.push({ processors: k, amdahl: multicoreAmdahl(p, k), gustafson: multicoreGustafson(p, k) });

  const pct = show(100 * p);
  const steps = [
    `Parallel part p = ${show(p)}, so the serial part is 1 − ${show(p)} = ${show(serial)}`,
    `Amdahl: speedup = 1 / (${show(serial)} + ${show(p)} / ${n}) = 1 / ${show(serial + p / n)} = ${show(amdahl)}`,
    `Efficiency = speedup / processors = ${show(amdahl)} / ${n} = ${show(100 * efficiency)}%`,
    serial > 0 ? `Limit with endless processors = 1 / serial part = 1 / ${show(serial)} = ${show(limit)}` : 'Nothing is serial, so the speedup has no limit: it equals the number of processors',
    `Gustafson: scaled speedup = ${show(serial)} + ${show(p)} × ${n} = ${show(gustafson)}`,
  ];
  if (halfAt !== undefined) steps.push(`Half of the limit (${show(limit / 2)}) is reached with p / (1 − p) = ${show(halfAt)} processors`);

  const ceiling = serial > 0 ? `no number of processors can pass ${show(limit)}` : 'there is no ceiling because nothing is serial';
  const answer = `With ${pct}% of the work parallel on ${n} ${n === 1 ? 'processor' : 'processors'}, Amdahl’s law gives a speedup of ${show(amdahl)} (efficiency ${show(100 * efficiency)}%), and ${ceiling}. For a job that grows with the machine, Gustafson’s law gives a scaled speedup of ${show(gustafson)}.`;
  return { input, serial, amdahl, efficiency, limit, gustafson, halfAt, table, steps, answer };
}
