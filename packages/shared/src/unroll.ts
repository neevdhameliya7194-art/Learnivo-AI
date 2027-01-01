/**
 * Loop unrolling and scheduling for the textbook loop  x[i] = x[i] + s  on a pipeline that starts
 * at most one instruction per cycle, in order:
 *   fld f0,0(x1) · fadd.d f4,f0,f2 · fsd f4,0(x1) · addi x1,x1,-8 · bne x1,x2,Loop
 * An instruction that needs a result waits: s1 stalls between a load and the add that uses it,
 * s2 between the add and the store of its result, 1 between addi and the branch. Unrolling k times
 * shares one addi and one branch among k elements and gives independent instructions to put in the
 * stall slots. Schedules come from list scheduling by longest remaining path. Deterministic, no AI.
 */

export const UNROLL_LIMITS = { maxFactor: 8, maxStall: 6, maxElements: 1000000 } as const;

export interface UnrollInput {
  elements: number;
  factor: number;
  loadStall: number;
  addStall: number;
}

export type UnrollKind = 'load' | 'add' | 'store' | 'overhead' | 'stall';

export interface UnrollSlot {
  cycle: number;
  kind: UnrollKind;
  text: string;
}

export interface UnrollVersion {
  id: 'plain' | 'scheduled' | 'unrolled' | 'both';
  name: string;
  slots: UnrollSlot[];
  cycles: number;
  instructions: number;
  stalls: number;
  perElement: number;
  /** Cycles for the whole array, any left-over elements run in the one-element loop. */
  total: number;
}

export interface UnrollBar {
  factor: number;
  overhead: number;
  stalls: number;
  perElement: number;
}

export interface UnrollResult {
  input: UnrollInput;
  versions: UnrollVersion[];
  passes: number;
  leftover: number;
  registers: number;
  speedup: number;
  /** Cycles per element of the scheduled loop for unrolling 1 to 8 times. */
  bars: UnrollBar[];
  answer: string;
}

export const UNROLL_EXAMPLES = [
  { label: 'Textbook, 4 times', elements: '1000', factor: '4', loadStall: '1', addStall: '2' },
  { label: 'Not unrolled', elements: '1000', factor: '1', loadStall: '1', addStall: '2' },
  { label: 'Twice, 101 elements', elements: '101', factor: '2', loadStall: '1', addStall: '2' },
  { label: 'Slow adder', elements: '1000', factor: '4', loadStall: '1', addStall: '6' },
] as const;

export function fmtUnroll(v: number): string {
  return String(Number(v.toPrecision(4))).replace('-', '−');
}

export function parseUnroll(elementsText: string, factorText: string, loadText: string, addText: string): { values?: UnrollInput; error?: string } {
  const L = UNROLL_LIMITS;
  const whole = (t: string) => (/^\d+$/.test(t.trim()) ? Number(t.trim()) : NaN);
  const elements = whole(elementsText);
  if (!(elements >= 1) || elements > L.maxElements) return { error: `The number of elements is a whole number from 1 to ${L.maxElements}.` };
  const factor = whole(factorText);
  if (!(factor >= 1) || factor > L.maxFactor) return { error: `Unroll 1 to ${L.maxFactor} times (1 means the loop is left as it is).` };
  if (factor > elements) return { error: `The loop has only ${elements} element${elements === 1 ? '' : 's'}, so it cannot be unrolled ${factor} times.` };
  const loadStall = whole(loadText);
  const addStall = whole(addText);
  if (!(loadStall >= 0) || loadStall > L.maxStall || !(addStall >= 0) || addStall > L.maxStall) return { error: `Each stall count is a whole number from 0 to ${L.maxStall}.` };
  return { values: { elements, factor, loadStall, addStall } };
}

interface Op {
  kind: Exclude<UnrollKind, 'stall'>;
  copy: number;
  /** Index of the instruction whose result this one needs, and the stalls between them. */
  need?: { from: number; stalls: number };
  /** Longest path to the end of the loop, in cycles. */
  rank: number;
  branch?: boolean;
}

// f2 holds the constant s, so it is left out.
const REGS = [0, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 24, 26, 28, 30, 1];

/** Cycle in which each instruction starts, for one pass through the loop. */
function unrollPass(factor: number, s1: number, s2: number, scheduled: boolean): UnrollSlot[] {
  const ops: Op[] = [];
  for (let i = 0; i < factor; i++) {
    ops.push({ kind: 'load', copy: i, rank: 3 + s1 + s2 });
    ops.push({ kind: 'add', copy: i, need: { from: 3 * i, stalls: s1 }, rank: 2 + s2 });
    ops.push({ kind: 'store', copy: i, need: { from: 3 * i + 1, stalls: s2 }, rank: 1 });
  }
  const addi = ops.length;
  ops.push({ kind: 'overhead', copy: -1, rank: 2 });
  ops.push({ kind: 'overhead', copy: -1, need: { from: addi, stalls: 1 }, rank: 0, branch: true });
  const start: (number | undefined)[] = ops.map(() => undefined);
  const order: number[] = [];
  const slots: UnrollSlot[] = [];
  for (let cycle = 1; order.length < ops.length; cycle++) {
    const ready = (j: number) => {
      const n = ops[j]!.need;
      if (!n) return true;
      const t = start[n.from];
      return t !== undefined && t + n.stalls < cycle;
    };
    let next: number | undefined;
    if (scheduled) {
      for (let j = 0; j < ops.length; j++) {
        if (start[j] !== undefined || !ready(j)) continue;
        // The branch ends the pass, so it goes last.
        if (ops[j]!.branch && order.length < ops.length - 1) continue;
        if (next === undefined || ops[j]!.rank > ops[next]!.rank) next = j;
      }
    } else if (ready(order.length)) next = order.length;
    if (next === undefined) {
      slots.push({ cycle, kind: 'stall', text: 'stall' });
      continue;
    }
    const moved = start[addi] !== undefined;
    start[next] = cycle;
    order.push(next);
    const op = ops[next]!;
    const at = -8 * op.copy + (moved ? 8 * factor : 0);
    const a = `f${REGS[2 * op.copy]}`;
    const b = `f${REGS[2 * op.copy + 1]}`;
    const text = op.branch ? 'bne x1,x2,Loop' : op.kind === 'overhead' ? `addi x1,x1,-${8 * factor}` : op.kind === 'load' ? `fld ${a},${at}(x1)` : op.kind === 'add' ? `fadd.d ${b},${a},f2` : `fsd ${b},${at}(x1)`;
    slots.push({ cycle, kind: op.kind, text });
  }
  return slots;
}

export function solveUnroll(input: UnrollInput): UnrollResult {
  const { elements: n, factor: k, loadStall: s1, addStall: s2 } = input;
  const passes = Math.floor(n / k);
  const leftover = n % k;
  const make = (id: UnrollVersion['id'], name: string, factor: number, scheduled: boolean): UnrollVersion => {
    const slots = unrollPass(factor, s1, s2, scheduled);
    const cycles = slots.length;
    const stalls = slots.filter((s) => s.kind === 'stall').length;
    const one = unrollPass(1, s1, s2, scheduled).length;
    return { id, name, slots, cycles, stalls, instructions: cycles - stalls, perElement: cycles / factor, total: factor === 1 ? n * cycles : passes * cycles + leftover * one };
  };
  const plain = make('plain', 'As written', 1, false);
  const sched = make('scheduled', 'Scheduled only', 1, true);
  const versions = k === 1 ? [plain, sched] : [plain, sched, make('unrolled', `Unrolled ×${k} only`, k, false), make('both', `Unrolled ×${k} and scheduled`, k, true)];
  const best = versions.at(-1)!;
  const speedup = plain.total / best.total;
  const bars = Array.from({ length: UNROLL_LIMITS.maxFactor }, (_, i) => {
    const slots = unrollPass(i + 1, s1, s2, true);
    const stalls = slots.filter((s) => s.kind === 'stall').length;
    return { factor: i + 1, overhead: 2 / (i + 1), stalls: stalls / (i + 1), perElement: slots.length / (i + 1) };
  });
  const f = fmtUnroll;
  const faster = plain.total === best.total ? 'the same as before' : `${f(speedup)} times faster`;
  const each = (v: UnrollVersion) => `${v.cycles} cycle${v.cycles === 1 ? '' : 's'}`;
  const answer =
    k === 1
      ? `As written, the loop takes ${each(plain)} per element; reordering the same five instructions brings it to ${sched.cycles}. For ${n} element${n === 1 ? '' : 's'}: ${sched.total} cycles instead of ${plain.total}, ${faster}.`
      : `Unrolled ${k} times and scheduled, one pass takes ${each(best)} for ${k} elements: ${f(best.perElement)} per element, against ${plain.cycles} as written and ${sched.cycles} with scheduling only. For ${n} elements: ${best.total} cycles instead of ${plain.total}, ${faster}.`;
  return { input, versions, passes, leftover, registers: 2 * k + 1, speedup, bars, answer };
}
