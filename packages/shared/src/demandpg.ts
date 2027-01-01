/**
 * Demand paging: what a page fault costs.
 *   effective access time  EAT = (1 − p) × memory access + p × page-fault service time
 *   slowdown               EAT / memory access
 *   to stay within t% slower: p ≤ (t / 100) × memory access / (fault time − memory access)
 * p is the page-fault rate, typed here as "one fault in every N accesses" (p = 1 / N).
 * Deterministic, no AI.
 */

export const DEMANDPG_LIMITS = { maxAccessNs: 10000, minFaultMs: 0.001, maxFaultMs: 1000, maxEvery: 1e9, maxSlowerPercent: 1000 } as const;

export interface DemandpgInput {
  /** Memory access time in nanoseconds. */
  accessNs: number;
  /** Page-fault service time in milliseconds. */
  faultMs: number;
  /** One page fault in every this many accesses. */
  every: number;
  /** Slowdown that can be tolerated, in percent. */
  slowerPercent: number;
}

export interface DemandpgResult {
  input: DemandpgInput;
  faultNs: number;
  /** Page-fault rate, 1 / every. */
  rate: number;
  /** Effective access time in nanoseconds. */
  eat: number;
  slowdown: number;
  /** Part of the effective access time that is fault handling, 0 to 1. */
  faultShare: number;
  /** Highest fault rate that keeps the slowdown within the tolerance (may be above 1). */
  maxRate: number;
  /** Fewest accesses per fault that keeps the slowdown within the tolerance; 1 when even a fault on every access is fine. */
  minEvery: number;
  /** Is the typed fault rate within the tolerance? */
  within: boolean;
  steps: string[];
  answer: string;
}

/** Whole numbers in full, others to `sf` significant figures, never in exponent form. */
export function demandpgShow(v: number, sf = 4): string {
  const n = Number.isInteger(v) ? v : Number(v.toPrecision(sf));
  const s = n !== 0 && Math.abs(n) < 1e-6 ? n.toFixed(15).replace(/0+$/, '') : String(n);
  return s.replace('-', '−');
}

/** A time given in nanoseconds, in the unit that reads best. */
export function demandpgTime(ns: number): string {
  if (ns < 1000) return `${demandpgShow(ns)} ns`;
  if (ns < 1e6) return `${demandpgShow(ns / 1e3)} µs`;
  return `${demandpgShow(ns / 1e6)} ms`;
}

/** Effective access time in nanoseconds for fault rate p. */
export function demandpgEat(accessNs: number, faultNs: number, rate: number): number {
  return (1 - rate) * accessNs + rate * faultNs;
}

const AMOUNT = /^(\d+\.?\d*|\.\d+)$/;

export function parseDemandpg(accessText: string, faultText: string, everyText: string, slowerText: string): { values?: DemandpgInput; error?: string } {
  const L = DEMANDPG_LIMITS;
  const at = accessText.trim();
  if (!AMOUNT.test(at) || Number(at) <= 0 || Number(at) > L.maxAccessNs) return { error: `Type the memory access time in nanoseconds as a number above 0 and up to ${L.maxAccessNs}, such as 200.` };
  const ft = faultText.trim();
  if (!AMOUNT.test(ft) || Number(ft) < L.minFaultMs || Number(ft) > L.maxFaultMs) return { error: `Type the page-fault service time in milliseconds as a number from ${L.minFaultMs} to ${L.maxFaultMs}, such as 8.` };
  if (Number(ft) * 1e6 <= Number(at)) return { error: 'The page-fault service time must be longer than the memory access time.' };
  const et = everyText.trim();
  if (!/^\d+$/.test(et) || Number(et) < 1 || Number(et) > L.maxEvery) return { error: 'Type how many accesses there are for each page fault as a whole number from 1 to 1000000000, such as 1000.' };
  const st = slowerText.trim().replace(/%$/, '').trim();
  if (!AMOUNT.test(st) || Number(st) <= 0 || Number(st) > L.maxSlowerPercent) return { error: `Type the slowdown you can accept as a percentage above 0 and up to ${L.maxSlowerPercent}, such as 10.` };
  return { values: { accessNs: Number(at), faultMs: Number(ft), every: Number(et), slowerPercent: Number(st) } };
}

export function solveDemandpg(input: DemandpgInput): DemandpgResult {
  const { accessNs: ma, faultMs, every, slowerPercent: t } = input;
  const faultNs = Number((faultMs * 1e6).toPrecision(12));
  const rate = 1 / every;
  const hitPart = (1 - rate) * ma;
  const faultPart = rate * faultNs;
  const eat = hitPart + faultPart;
  const slowdown = eat / ma;
  const faultShare = faultPart / eat;
  const extra = (t / 100) * ma;
  const gap = faultNs - ma;
  const maxRate = extra / gap;
  // Rounded first so that 399990.0000000001 does not become 399991.
  const minEvery = maxRate >= 1 ? 1 : Math.ceil(Number((gap / extra).toFixed(6)));
  const within = every >= minEvery;

  const s6 = (v: number) => demandpgShow(v, 6);
  const steps = [
    `Page-fault rate p = 1 / ${every}`,
    `Page-fault service time = ${s6(faultMs)} ms = ${s6(faultNs)} ns`,
    `EAT = (1 − p) × memory access + p × fault time = (1 − 1/${every}) × ${s6(ma)} + (1/${every}) × ${s6(faultNs)} = ${s6(hitPart)} + ${s6(faultPart)} = ${s6(eat)} ns`,
    `Slowdown = EAT / memory access = ${s6(eat)} / ${s6(ma)} = ${demandpgShow(slowdown)}`,
    `Part of the time spent on page faults = ${s6(faultPart)} / ${s6(eat)} = ${demandpgShow(100 * faultShare)}%`,
    maxRate >= 1
      ? `For at most ${demandpgShow(t)}% slower the EAT may reach ${s6(ma + extra)} ns, which is at least the fault time, so any fault rate is acceptable`
      : `For at most ${demandpgShow(t)}% slower: p × (${s6(faultNs)} − ${s6(ma)}) ≤ ${demandpgShow(t / 100)} × ${s6(ma)}, so p ≤ ${s6(extra)} / ${s6(gap)}: no more than one fault in every ${minEvery} accesses`,
  ];

  const times = slowdown < 1.0005 ? 'almost the same as' : `${demandpgShow(slowdown)} times`;
  const target =
    maxRate >= 1
      ? `Even a fault on every access stays within ${demandpgShow(t)}% slower.`
      : `To stay within ${demandpgShow(t)}% slower there must be at most one fault in every ${minEvery} accesses, ${within ? 'which this rate meets' : 'so this rate is too high'}.`;
  const answer = `With ${every === 1 ? 'a page fault on every access' : `one page fault in every ${every} accesses`}, the effective access time is ${demandpgTime(eat)}: ${times} the ${demandpgTime(ma)} memory access, with ${demandpgShow(100 * faultShare)}% of the time spent on page faults. ${target}`;
  return { input, faultNs, rate, eat, slowdown, faultShare, maxRate, minEvery, within, steps, answer };
}
