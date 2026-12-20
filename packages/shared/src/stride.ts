/**
 * Proportional-share CPU scheduling: stride scheduling and lottery scheduling.
 * Each process holds tickets; its fair share of the CPU is tickets ÷ total tickets.
 *   Stride: stride = L ÷ tickets for a large number L. Every pass value starts at 0; each quantum the
 *   process with the smallest pass runs (ties go to the one listed first) and its pass grows by its stride.
 *   Lottery: each quantum a winning ticket 0 … total − 1 is drawn and the process holding it runs.
 *   The draw uses a seeded generator (mulberry32), so the same seed always gives the same schedule.
 * Stride is deterministic and stays within about one quantum of the fair share; lottery is fair only
 * on average and drifts by about √(quanta). Deterministic, no AI.
 */

export const STRIDE_LIMITS = { maxProcs: 8, maxTickets: 1000, maxQuanta: 200, maxL: 1_000_000, maxSeed: 99_999 } as const;

export interface StrideProc {
  name: string;
  tickets: number;
}

export interface StrideInput {
  procs: StrideProc[];
  quanta: number;
  /** The large number L divided by the tickets to get each stride. */
  big: number;
  seed: number;
}

export interface StrideStep {
  /** Quantum number, 1-based. */
  t: number;
  /** Pass values before this quantum, one per process. */
  passBefore: number[];
  /** Index of the process that runs. */
  run: number;
  /** Lottery: the winning ticket and the process holding it. */
  ticket: number;
  lotteryRun: number;
}

export interface StrideRow {
  name: string;
  tickets: number;
  stride: number;
  /** Fair share as a fraction and as quanta. */
  share: number;
  expected: number;
  strideGot: number;
  lotteryGot: number;
  /** Ticket numbers this process holds, first and last. */
  from: number;
  to: number;
  finalPass: number;
}

export interface StrideResult {
  input: StrideInput;
  total: number;
  rows: StrideRow[];
  steps: StrideStep[];
  /** Largest |quanta received − fair share so far| over all processes and all times. */
  strideMaxGap: number;
  lotteryMaxGap: number;
  /** The same at the end only. */
  strideEndGap: number;
  lotteryEndGap: number;
  answer: string;
}

export const stSig = (v: number) => {
  if (Math.abs(v) < 1e-9) return '0';
  return Number(v.toPrecision(4)).toString().replace('-', '−');
};

/** mulberry32: a small seeded generator returning numbers in [0, 1). */
export function strideRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const whole = (t: string) => (/^\s*\d+\s*$/.test(t) ? Number(t.trim()) : NaN);

export function parseStride(procText: string, quantaText: string, bigText: string, seedText: string): { values?: StrideInput; error?: string } {
  const lines = procText
    .split(/[\n,;]+/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return { error: 'List at least two processes, one per line or separated by commas, as a name and its tickets, such as A 100.' };
  if (lines.length > STRIDE_LIMITS.maxProcs) return { error: `Use at most ${STRIDE_LIMITS.maxProcs} processes.` };
  const procs: StrideProc[] = [];
  for (const l of lines) {
    const m = /^([A-Za-z][A-Za-z0-9_]{0,7})\s*[:=]?\s+(\S+)$/.exec(l) ?? /^([A-Za-z][A-Za-z0-9_]{0,7})\s*[:=]\s*(\S+)$/.exec(l);
    if (!m) return { error: `"${l}" should be a name (a letter, then up to 7 letters or digits) and a number of tickets, such as A 100.` };
    const tickets = whole(m[2]!);
    if (!Number.isInteger(tickets) || tickets < 1 || tickets > STRIDE_LIMITS.maxTickets) return { error: `${m[1]} needs a whole number of tickets from 1 to ${STRIDE_LIMITS.maxTickets}.` };
    if (procs.some((p) => p.name.toLowerCase() === m[1]!.toLowerCase())) return { error: `The name ${m[1]} is used twice.` };
    procs.push({ name: m[1]!, tickets });
  }
  const quanta = whole(quantaText);
  if (!Number.isInteger(quanta) || quanta < 1 || quanta > STRIDE_LIMITS.maxQuanta) return { error: `The number of time slices (quanta) is a whole number from 1 to ${STRIDE_LIMITS.maxQuanta}.` };
  const big = whole(bigText);
  const most = Math.max(...procs.map((p) => p.tickets));
  if (!Number.isInteger(big) || big < 1 || big > STRIDE_LIMITS.maxL) return { error: `The large number L is a whole number from 1 to ${STRIDE_LIMITS.maxL.toLocaleString('en-IN')}.` };
  if (big < most) return { error: `L must be at least the largest ticket count (${most}), so every stride is 1 or more.` };
  const seed = whole(seedText);
  if (!Number.isInteger(seed) || seed > STRIDE_LIMITS.maxSeed) return { error: `The lottery seed is a whole number from 0 to ${STRIDE_LIMITS.maxSeed.toLocaleString('en-IN')}.` };
  return { values: { procs, quanta, big, seed } };
}

export function solveStride(input: StrideInput): StrideResult {
  const { procs, quanta, big, seed } = input;
  const n = procs.length;
  const total = procs.reduce((s, p) => s + p.tickets, 0);
  const strides = procs.map((p) => big / p.tickets);
  const pass = procs.map(() => 0);
  const sGot = procs.map(() => 0);
  const lGot = procs.map(() => 0);
  const rand = strideRng(seed);
  const steps: StrideStep[] = [];
  let strideMaxGap = 0;
  let lotteryMaxGap = 0;
  for (let t = 1; t <= quanta; t++) {
    let run = 0;
    for (let i = 1; i < n; i++) if (pass[i]! < pass[run]! - 1e-9) run = i;
    const passBefore = [...pass];
    pass[run]! += strides[run]!;
    sGot[run]!++;
    const ticket = Math.floor(rand() * total);
    let lotteryRun = 0;
    for (let acc = procs[0]!.tickets; ticket >= acc; acc += procs[++lotteryRun]!.tickets);
    lGot[lotteryRun]!++;
    steps.push({ t, passBefore, run, ticket, lotteryRun });
    for (let i = 0; i < n; i++) {
      const fair = (t * procs[i]!.tickets) / total;
      strideMaxGap = Math.max(strideMaxGap, Math.abs(sGot[i]! - fair));
      lotteryMaxGap = Math.max(lotteryMaxGap, Math.abs(lGot[i]! - fair));
    }
  }
  let from = 0;
  const rows: StrideRow[] = procs.map((p, i) => {
    const row: StrideRow = {
      name: p.name,
      tickets: p.tickets,
      stride: strides[i]!,
      share: p.tickets / total,
      expected: (quanta * p.tickets) / total,
      strideGot: sGot[i]!,
      lotteryGot: lGot[i]!,
      from,
      to: from + p.tickets - 1,
      finalPass: pass[i]!,
    };
    from += p.tickets;
    return row;
  });
  const strideEndGap = Math.max(...rows.map((r) => Math.abs(r.strideGot - r.expected)));
  const lotteryEndGap = Math.max(...rows.map((r) => Math.abs(r.lotteryGot - r.expected)));
  const list = (k: 'strideGot' | 'lotteryGot') => rows.map((r) => `${r.name} ${r[k]}`).join(', ');
  const answer = `Over ${quanta} quanta the fair shares are ${rows.map((r) => `${r.name} ${stSig(r.expected)}`).join(', ')}. Stride scheduling gives ${list('strideGot')} (at most ${stSig(strideEndGap)} off at the end); lottery with seed ${seed} gives ${list('lotteryGot')} (at most ${stSig(lotteryEndGap)} off).`;
  return { input, total, rows, steps, strideMaxGap, lotteryMaxGap, strideEndGap, lotteryEndGap, answer };
}
