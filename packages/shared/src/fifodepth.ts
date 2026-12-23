/**
 * Depth of a FIFO between two clock domains.
 * Writer: bursts of B words, one per write clock, one burst in every W write clocks.
 * Reader: m words in every n read clocks, spread evenly.
 * Burst part: L − L·ρ with ρ = read rate / write rate in the burst; L = B, or 2B when two bursts can touch.
 * Each pointer crosses to the other clock through s flip-flops, so both sides see it late.
 * Whole-number arithmetic (kHz) for every rounding. Deterministic, no AI.
 */

export const FIFO_LIMITS = { burst: 4096, period: 100000, cycles: 100, sync: 4 } as const;

export interface FifoInput {
  /** Clocks in kHz. */
  fw: number;
  fr: number;
  burst: number;
  /** Write clocks from one burst to the next. */
  period: number;
  /** The reader takes `take` words in `every` read clocks. */
  take: number;
  every: number;
  sync: number;
  /** One burst can end its period and the next one can start the following period. */
  touch: boolean;
}

export interface FifoResult {
  input: FifoInput;
  /** Longest run of words without a gap. */
  run: number;
  /** Words per second in thousands. */
  writeAvg: number;
  readRate: number;
  ok: boolean;
  /** Time of the run in µs, and words read in that time. */
  runTime: number;
  readInRun: number;
  burstPart: number;
  /** Words that the reader does not see yet. */
  lateWrites: number;
  /** Freed places that the writer does not see yet. */
  lateReads: number;
  needed: number;
  /** Next power of two, its address bits and the pointer bits. */
  depth: number;
  bits: number;
  /** Fill level against time in µs (straight lines between the points), without synchroniser delay. */
  level: { t: number; v: number }[];
  answer: string;
}

const four = (v: number) => String(Number(v.toPrecision(4)));
const words = (n: number) => `${n} word${n === 1 ? '' : 's'}`;

export function solveFifo(input: FifoInput): FifoResult {
  const { fw, fr, burst, period, take, every, sync, touch } = input;
  const run = touch && period > burst ? 2 * burst : burst;
  const writeAvg = (fw * burst) / period;
  const readRate = (fr * take) / every;
  // Compared as whole numbers: fw·B/W ≤ fr·m/n.
  const ok = fw * burst * every <= fr * take * period;
  // L − L·fr·m/(fw·n), rounded up.
  const grow = fw * every - fr * take;
  const burstPart = Math.max(1, Math.ceil((run * grow) / (fw * every)));
  const lateWrites = Math.ceil((sync * fw) / fr);
  const lateReads = Math.ceil((sync * fr) / fw);
  const needed = burstPart + lateWrites + lateReads;
  const bits = Math.max(1, Math.ceil(Math.log2(needed)));
  const depth = 2 ** bits;
  const runTime = (run * 1000) / fw;
  const readInRun = (runTime * readRate) / 1000;

  // Level: burst, gap, burst, gap (the reader stops when the FIFO is empty).
  const level = [{ t: 0, v: 0 }];
  const lineTo = (dt: number, rate: number) => {
    const p = level.at(-1)!;
    const v = p.v + (dt * rate) / 1000;
    if (v < 0 && rate < 0) {
      if (p.v > 0) level.push({ t: p.t + (p.v * 1000) / -rate, v: 0 });
      level.push({ t: p.t + dt, v: 0 });
    } else level.push({ t: p.t + dt, v: Math.max(0, v) });
  };
  const gap = ((period - burst) * 1000) / fw;
  lineTo(runTime, fw - readRate);
  for (let i = 0; i < 2; i++) {
    lineTo(gap, -readRate);
    if (i === 0) lineTo((burst * 1000) / fw, fw - readRate);
  }

  const answer = ok
    ? `The FIFO needs ${words(needed)}. The next power of two is ${depth}.`
    : `No depth is enough: on average ${four(writeAvg / 1000)} million words come in every second, but only ${four(readRate / 1000)} million can go out.`;
  return { input, run, writeAvg, readRate, ok, runTime, readInRun, burstPart, lateWrites, lateReads, needed, depth, bits, level, answer };
}

export function parseFifo(t: { fw: string; fr: string; burst: string; period: string; take: string; every: string; sync: string; touch: boolean }): { values?: FifoInput; error?: string } {
  const clock = (s: string) => {
    const v = /^\d{1,4}([.,]\d{1,3})?$/.test(s.trim()) ? Math.round(Number(s.trim().replace(',', '.')) * 1000) : NaN;
    return v >= 1000 && v <= 2_000_000 ? v : NaN;
  };
  const whole = (s: string, lo: number, hi: number) => (/^\d{1,6}$/.test(s.trim()) && Number(s) >= lo && Number(s) <= hi ? Number(s) : NaN);
  const fw = clock(t.fw);
  if (Number.isNaN(fw)) return { error: 'The write clock must be 1 to 2000 MHz, with at most 3 decimals.' };
  const fr = clock(t.fr);
  if (Number.isNaN(fr)) return { error: 'The read clock must be 1 to 2000 MHz, with at most 3 decimals.' };
  const burst = whole(t.burst, 1, FIFO_LIMITS.burst);
  if (Number.isNaN(burst)) return { error: `A burst has 1 to ${FIFO_LIMITS.burst} words.` };
  const period = whole(t.period, 1, FIFO_LIMITS.period);
  if (Number.isNaN(period)) return { error: `The time from burst to burst is 1 to ${FIFO_LIMITS.period} write clocks.` };
  if (period < burst) return { error: `${burst} words need at least ${burst} write clocks, so the time from burst to burst cannot be ${period}.` };
  const every = whole(t.every, 1, FIFO_LIMITS.cycles);
  const take = whole(t.take, 1, FIFO_LIMITS.cycles);
  if (Number.isNaN(take) || Number.isNaN(every)) return { error: `The reader takes 1 to ${FIFO_LIMITS.cycles} words in 1 to ${FIFO_LIMITS.cycles} read clocks.` };
  if (take > every) return { error: `The reader takes at most one word per clock, so ${take} words in ${every} clock${every === 1 ? '' : 's'} is too much.` };
  const sync = whole(t.sync, 0, FIFO_LIMITS.sync);
  if (Number.isNaN(sync)) return { error: `Use 0 to ${FIFO_LIMITS.sync} synchroniser flip-flops.` };
  if (sync === 0 && fw !== fr) return { error: 'Two different clocks need synchronisers. Use 0 only when both sides have the same clock.' };
  return { values: { fw, fr, burst, period, take, every, sync, touch: t.touch } };
}
