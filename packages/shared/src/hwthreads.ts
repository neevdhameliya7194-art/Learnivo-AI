/**
 * Hardware multithreading: how four kinds of core fill their issue slots with the same threads.
 * A thread is a list of instruction groups with stall cycles between them. After a group has been
 * issued completely, the thread can continue in the next cycle, or after its stall cycles.
 *  one     threads one after another, no switching cost
 *  coarse  changes the thread at a long stall; every change costs empty cycles
 *  fine    another ready thread in every cycle (round robin), one thread per cycle
 *  smt     several threads share one cycle; A is served first, then B, and so on
 * Deterministic, no AI.
 */

export const HWT_LIMITS = { threads: 4, groups: 12, width: 6, stall: 20, span: 24, penalty: 5 } as const;

export type HwtPolicy = 'one' | 'coarse' | 'fine' | 'smt';
export const HWT_POLICIES: { id: HwtPolicy; name: string }[] = [
  { id: 'one', name: 'One after another' },
  { id: 'coarse', name: 'Coarse-grained' },
  { id: 'fine', name: 'Fine-grained' },
  { id: 'smt', name: 'SMT' },
];

export interface HwtGroup {
  size: number;
  /** Stall cycles before this group can be issued. */
  stall: number;
}

export interface HwtInput {
  width: number;
  /** Threads A, B, C, D. */
  threads: HwtGroup[][];
  /** Coarse-grained: a stall of at least this many cycles causes a change. */
  long: number;
  /** Coarse-grained: empty cycles for a change of thread. */
  penalty: number;
}

export interface HwtRun {
  policy: HwtPolicy;
  name: string;
  /** Per cycle and slot: number of the thread, or −1 for an empty slot. */
  grid: number[][];
  /** Coarse-grained: cycles spent on changing the thread. */
  changing: boolean[];
  cycles: number;
  ipc: number;
  /** Empty slots in cycles that issue nothing. */
  vertical: number;
  /** Empty slots in cycles that issue something. */
  horizontal: number;
  answer: string;
}

export interface HwtResult {
  input: HwtInput;
  total: number;
  runs: Record<HwtPolicy, HwtRun>;
}

const four = (v: number) => String(Number(v.toPrecision(4)));
export const hwtName = (i: number) => String.fromCharCode(65 + i);

function simulate(input: HwtInput, policy: HwtPolicy): Pick<HwtRun, 'grid' | 'changing'> {
  const { width, threads, long, penalty } = input;
  const n = threads.length;
  const next = threads.map(() => 0);
  const left = threads.map((t) => t[0]!.size);
  const readyAt = threads.map(() => 0);
  const grid: number[][] = [];
  const changing: boolean[] = [];
  const done = (i: number) => next[i]! >= threads[i]!.length;
  const ready = (i: number, t: number) => !done(i) && readyAt[i]! <= t;
  /** Issues up to `room` instructions of thread i in cycle t. */
  const issue = (i: number, t: number, room: number, row: number[]) => {
    const k = Math.min(room, left[i]!);
    for (let j = 0; j < k; j++) row.push(i);
    left[i] = left[i]! - k;
    if (left[i] === 0) {
      next[i] = next[i]! + 1;
      const g = threads[i]![next[i]!];
      if (g) {
        left[i] = g.size;
        readyAt[i] = t + 1 + g.stall;
      }
    }
    return k;
  };
  let current = 0;
  let busy = 0;
  let from = 0;
  for (let t = 0; threads.some((_, i) => !done(i)); t++) {
    const row: number[] = [];
    changing.push(false);
    if (policy === 'one') {
      if (done(current)) {
        current++;
        // The next thread starts from its beginning.
        readyAt[current] = t;
      }
      if (ready(current, t)) issue(current, t, width, row);
    } else if (policy === 'coarse') {
      if (busy === 0 && !ready(current, t)) {
        // A short stall is waited out.
        const leave = done(current) || threads[current]![next[current]!]!.stall >= long;
        const other = leave ? Array.from({ length: n - 1 }, (_, k) => (current + 1 + k) % n).find((i) => ready(i, t)) : undefined;
        if (other !== undefined) {
          current = other;
          busy = penalty;
        }
      }
      if (busy > 0) {
        busy--;
        changing[t] = true;
      } else if (ready(current, t)) issue(current, t, width, row);
    } else if (policy === 'fine') {
      const i = Array.from({ length: n }, (_, k) => (from + k) % n).find((k) => ready(k, t));
      if (i !== undefined) {
        issue(i, t, width, row);
        from = (i + 1) % n;
      }
    } else {
      const able = threads.map((_, i) => ready(i, t));
      let room = width;
      for (let i = 0; i < n; i++) if (able[i] && room > 0) room -= issue(i, t, room, row);
    }
    while (row.length < width) row.push(-1);
    grid.push(row);
  }
  return { grid, changing };
}

export function solveHwt(input: HwtInput): HwtResult {
  const total = input.threads.flat().reduce((a, g) => a + g.size, 0);
  const run = ({ id, name }: (typeof HWT_POLICIES)[number]): HwtRun => {
    const { grid, changing } = simulate(input, id);
    const cycles = grid.length;
    const empty = (r: number[]) => r.filter((x) => x < 0).length;
    const vertical = grid.filter((r) => empty(r) === input.width).length * input.width;
    const horizontal = cycles * input.width - total - vertical;
    const ipc = total / cycles;
    return {
      policy: id,
      name,
      grid,
      changing,
      cycles,
      ipc,
      vertical,
      horizontal,
      answer: `${name}: ${total} instruction${total === 1 ? '' : 's'} in ${cycles} cycle${cycles === 1 ? '' : 's'}, IPC ${four(ipc)}. ${total} of ${cycles * input.width} slots are used (${four((100 * total) / (cycles * input.width))}%).`,
    };
  };
  const [one, coarse, fine, smt] = HWT_POLICIES.map(run) as [HwtRun, HwtRun, HwtRun, HwtRun];
  return { input, total, runs: { one, coarse, fine, smt } };
}

export function parseHwt(widthText: string, threadText: string, longText: string, penaltyText: string): { values?: HwtInput; error?: string } {
  const whole = (s: string) => (/^\d{1,3}$/.test(s.trim()) ? Number(s) : NaN);
  const width = whole(widthText);
  if (!(width >= 1 && width <= HWT_LIMITS.width)) return { error: `The issue width must be a whole number from 1 to ${HWT_LIMITS.width}.` };
  const lines = threadText.split(/[\n;]/).map((l) => l.trim()).filter(Boolean);
  if (!lines.length) return { error: 'Type one thread per line, such as 2 1 -3 2.' };
  if (lines.length > HWT_LIMITS.threads) return { error: `Use at most ${HWT_LIMITS.threads} threads.` };
  const threads: HwtGroup[][] = [];
  for (const [i, l] of lines.entries()) {
    const who = `Thread ${hwtName(i)}`;
    const groups: HwtGroup[] = [];
    let stall = 0;
    for (const tok of l.replace(/^[A-Da-d]\s*:/, '').replace(/−/g, '-').split(/[\s,]+/).filter(Boolean)) {
      const m = /^(-?)(\d{0,2})$/.exec(tok);
      if (!m) return { error: `${who}: "${tok}" is not a number of instructions, and not a stall such as -3.` };
      const v = m[2] === '' ? 1 : Number(m[2]);
      if (m[1]) {
        if (v < 1 || v > HWT_LIMITS.stall) return { error: `${who}: a stall lasts 1 to ${HWT_LIMITS.stall} cycles.` };
        if (!groups.length) return { error: `${who} must start with instructions, not with a stall.` };
        stall += v;
      } else {
        if (v < 1 || v > width) return { error: `${who}: a group has 1 to ${width} instruction${width === 1 ? '' : 's'}, because the core issues at most ${width} per cycle.` };
        groups.push({ size: v, stall });
        stall = 0;
      }
    }
    if (!groups.length) return { error: `${who} has no instructions.` };
    if (stall) return { error: `${who} must end with instructions. A stall at the end changes nothing.` };
    if (groups.length > HWT_LIMITS.groups) return { error: `${who}: use at most ${HWT_LIMITS.groups} groups.` };
    if (groups.reduce((a, g) => a + 1 + g.stall, 0) > HWT_LIMITS.span) return { error: `${who} must need at most ${HWT_LIMITS.span} cycles on its own.` };
    threads.push(groups);
  }
  const long = whole(longText);
  if (!(long >= 1 && long <= HWT_LIMITS.stall)) return { error: `The long stall must be 1 to ${HWT_LIMITS.stall} cycles.` };
  const penalty = whole(penaltyText);
  if (!(penalty >= 0 && penalty <= HWT_LIMITS.penalty)) return { error: `A change of thread costs 0 to ${HWT_LIMITS.penalty} cycles.` };
  return { values: { width, threads, long, penalty } };
}
