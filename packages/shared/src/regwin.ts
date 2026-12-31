/**
 * Overlapping register windows (as in SPARC). Each procedure sees 8 global, 8 in, 8 local and
 * 8 out registers; the caller's outs are the callee's ins, so arguments move without memory.
 * The windows form a ring. One is kept free for the trap handler, so at most windows − 1
 * procedures stay in registers. A call with no free window spills the oldest one (16 registers);
 * a return to a spilled one fills it again. Deterministic, no AI.
 */

export const REGWIN_SAVED = 16;

export interface RegWinInput {
  windows: number;
  /** C = call, R = return. */
  trace: ('C' | 'R')[];
}

export interface RegWinRow {
  /** 0 = before the first step. */
  step: number;
  op: 'C' | 'R' | null;
  /** Procedures active; main has depth 1. */
  depth: number;
  /** Oldest depth still in registers; the ones below it are in memory. */
  oldest: number;
  /** Window number of the running procedure. */
  current: number;
  trap: 'spill' | 'fill' | null;
  note: string;
}

export interface RegWinResult {
  input: RegWinInput;
  rows: RegWinRow[];
  registers: number;
  calls: number;
  returns: number;
  spills: number;
  fills: number;
  /** Registers moved to or from memory, with windows and by saving 16 at every call. */
  moved: number;
  plain: number;
  deepest: number;
  answer: string;
}

export const REGWIN_EXAMPLES: { label: string; windows: string; trace: string }[] = [
  { label: 'Deep calls', windows: '4', trace: 'C C C C R R R R' },
  { label: 'Up and down', windows: '4', trace: 'C R C C R C R R C R' },
  { label: 'Three windows', windows: '3', trace: 'C C R C R C R R' },
];

export function parseRegWin(windowsText: string, traceText: string): { values?: RegWinInput; error?: string } {
  const windows = /^\d+$/.test(windowsText.trim()) ? Number(windowsText) : NaN;
  if (!(windows >= 3 && windows <= 8)) return { error: 'Use 3 to 8 windows (a whole number).' };
  const trace = traceText.toUpperCase().replace(/[\s,]+/g, '').split('');
  if (!trace.length) return { error: 'Type the calls and returns, such as C C R R.' };
  if (trace.length > 40) return { error: 'Use at most 40 calls and returns.' };
  let depth = 1;
  for (const [i, x] of trace.entries()) {
    if (x !== 'C' && x !== 'R') return { error: `“${x}” is not a step. Use C for a call and R for a return.` };
    depth += x === 'C' ? 1 : -1;
    if (depth < 1) return { error: `Step ${i + 1} returns from main. There is no call left to return from.` };
  }
  return { values: { windows, trace: trace as ('C' | 'R')[] } };
}

/** The ring position of a procedure at some depth (main is in window 0). */
export function regwinSlot(depth: number, windows: number): number {
  return (depth - 1) % windows;
}

export function solveRegWin(input: RegWinInput): RegWinResult {
  const { windows, trace } = input;
  let depth = 1;
  let oldest = 1;
  let spills = 0;
  let fills = 0;
  let deepest = 1;
  const rows: RegWinRow[] = [{ step: 0, op: null, depth, oldest, current: 0, trap: null, note: 'main runs in window 0.' }];
  for (const [i, op] of trace.entries()) {
    let trap: RegWinRow['trap'] = null;
    let note: string;
    if (op === 'C') {
      depth++;
      const slot = regwinSlot(depth, windows);
      if (depth - oldest + 1 > windows - 1) {
        note = `Call: no window is free. The ins and locals of depth ${oldest} (window ${regwinSlot(oldest, windows)}) go to memory, then depth ${depth} runs in window ${slot}.`;
        oldest++;
        spills++;
        trap = 'spill';
      } else note = `Call: depth ${depth} runs in window ${slot}. Its ins are the outs of the caller, so nothing is copied.`;
    } else {
      depth--;
      const slot = regwinSlot(depth, windows);
      if (depth < oldest) {
        note = `Return: depth ${depth} is in memory. Its 16 registers are read back into window ${slot}.`;
        oldest--;
        fills++;
        trap = 'fill';
      } else note = `Return: depth ${depth} is still in window ${slot}, so nothing is read from memory.`;
    }
    deepest = Math.max(deepest, depth);
    rows.push({ step: i + 1, op, depth, oldest, current: regwinSlot(depth, windows), trap, note });
  }
  const calls = trace.filter((x) => x === 'C').length;
  const returns = trace.length - calls;
  const moved = REGWIN_SAVED * (spills + fills);
  const plain = REGWIN_SAVED * trace.length;
  const s = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;
  return {
    input,
    rows,
    registers: 8 + 16 * windows,
    calls,
    returns,
    spills,
    fills,
    moved,
    plain,
    deepest,
    answer: `${s(spills, 'spill')} and ${s(fills, 'fill')}: ${moved} registers go to or from memory, against ${plain} when every call saves 16.`,
  };
}
