/**
 * A race condition on one shared variable. Every thread runs x = x ∘ k as three machine steps
 * (load, compute, store), and the schedule says whose step comes next. All interleavings are
 * counted, so the page can show every value x may end with. Deterministic, no AI.
 */

export const RACE_LIMITS = { maxThreads: 4, maxValue: 1000, maxSteps: 40 } as const;

export interface RaceOp {
  op: '+' | '-' | '*';
  k: number;
}

export interface RaceInput {
  start: number;
  ops: RaceOp[];
  /** Whose turn it is, as thread numbers from 0. */
  schedule: number[];
  lock: boolean;
}

export interface RaceRow {
  step: number;
  /** Thread number from 0. */
  thread: number;
  action: 'load' | 'compute' | 'store' | 'wait' | 'done';
  code: string;
  /** Shared value and every thread's register after this step. */
  x: number;
  regs: (number | null)[];
  /** True when this store wipes out a store made after this thread's load. */
  overwrites: boolean;
  note: string;
}

export interface RaceOutcome {
  value: number;
  /** Number of interleavings that end with this value. */
  ways: number;
  /** True if running the threads one after another, in some order, gives this value. */
  serial: boolean;
}

export interface RaceResult {
  input: RaceInput;
  rows: RaceRow[];
  final: number;
  outcomes: RaceOutcome[];
  total: number;
  /** How many of the interleavings end with a value no serial order gives. */
  wrong: number;
  /** The final value is one that some serial order gives. */
  correct: boolean;
  lost: number;
  answer: string;
}

export const showRace = (v: number): string => String(v).replace('-', '−');
const OP_SIGN = { '+': '+', '-': '−', '*': '×' } as const;
export const raceOpText = (o: RaceOp): string => `x = x ${OP_SIGN[o.op]} ${o.k}`;
const apply = (v: number, o: RaceOp) => (o.op === '+' ? v + o.k : o.op === '-' ? v - o.k : v * o.k);

export function parseRace(f: { start: string; ops: string; schedule: string; lock: boolean }): { values?: RaceInput; error?: string } {
  const L = RACE_LIMITS;
  const s = f.start.trim().replace('−', '-');
  if (!/^-?\d+$/.test(s) || Math.abs(Number(s)) > L.maxValue) return { error: `x must start as a whole number from −${L.maxValue} to ${L.maxValue}.` };
  const words = f.ops.split(/[\s,;]+/).filter(Boolean);
  if (words.length < 2 || words.length > L.maxThreads) return { error: `Give 2 to ${L.maxThreads} threads, one operation each, such as +1 +1.` };
  const ops: RaceOp[] = [];
  for (const w of words) {
    const m = /^([+\-−*×])(\d{1,3})$/.exec(w);
    if (!m) return { error: `"${w}" is not an operation. Use +, − or * and a whole number up to 999, such as +1 or *2.` };
    ops.push({ op: m[1] === '+' ? '+' : m[1] === '*' || m[1] === '×' ? '*' : '-', k: Number(m[2]) });
  }
  const turns = f.schedule.toUpperCase().split(/[\s,;]+/).filter(Boolean);
  if (turns.length > L.maxSteps) return { error: `Use at most ${L.maxSteps} turns.` };
  const schedule: number[] = [];
  for (const t of turns) {
    const m = /^T?([1-9])$/.exec(t);
    if (!m || Number(m[1]) > ops.length) return { error: `"${t}" is not one of the threads. Use T1 to T${ops.length}.` };
    schedule.push(Number(m[1]) - 1);
  }
  return { values: { start: s === '-0' ? 0 : Number(s), ops, schedule, lock: f.lock } };
}

/** Every final value with the number of interleavings that reach it. */
export function raceOutcomes(start: number, ops: RaceOp[]): Map<number, number> {
  const memo = new Map<string, Map<number, number>>();
  const go = (x: number, pcs: number[], regs: number[]): Map<number, number> => {
    if (pcs.every((p) => p === 3)) return new Map([[x, 1]]);
    const key = `${x}|${pcs.join()}|${regs.join()}`;
    const known = memo.get(key);
    if (known) return known;
    const out = new Map<number, number>();
    pcs.forEach((pc, i) => {
      if (pc === 3) return;
      const p = pcs.map((v, j) => (j === i ? v + 1 : v));
      // A register no longer matters once it has been stored, so it is cleared to share work.
      const r = regs.map((v, j) => (j !== i ? v : pc === 0 ? x : pc === 1 ? apply(v, ops[i]!) : 0));
      for (const [v, n] of go(pc === 2 ? regs[i]! : x, p, r)) out.set(v, (out.get(v) ?? 0) + n);
    });
    memo.set(key, out);
    return out;
  };
  return go(start, ops.map(() => 0), ops.map(() => 0));
}

/** The values that running whole threads one after another can give. */
export function raceSerial(start: number, ops: RaceOp[]): Set<number> {
  if (!ops.length) return new Set([start]);
  return new Set(ops.flatMap((o, i) => [...raceSerial(apply(start, o), ops.filter((_, j) => j !== i))]));
}

export function solveRace(input: RaceInput): RaceResult {
  const { start, ops, schedule, lock } = input;
  const n = ops.length;
  const pcs = ops.map(() => 0);
  const regs: (number | null)[] = ops.map(() => null);
  const loadedAt = ops.map(() => 0);
  let x = start;
  let holder: number | null = null;
  let lastStore = 0;
  let lost = 0;
  const rows: RaceRow[] = [];
  const turn = (i: number) => {
    const o = ops[i]!;
    const name = `T${i + 1}`;
    const r = `r${i + 1}`;
    const step = rows.length + 1;
    let action: RaceRow['action'];
    let code: string;
    let note: string;
    let overwrites = false;
    if (pcs[i] === 3) {
      [action, code, note] = ['done', '—', `${name} has already finished, so this turn does nothing.`];
    } else if (lock && holder !== null && holder !== i) {
      [action, code, note] = ['wait', 'waits for the lock', `${name} wants the lock, but T${holder + 1} holds it. ${name} waits.`];
    } else if (pcs[i] === 0) {
      if (lock) holder = i;
      regs[i] = x;
      loadedAt[i] = step;
      pcs[i] = 1;
      [action, code, note] = ['load', `${r} ← x`, `${name} ${lock ? 'takes the lock and ' : ''}loads x = ${showRace(x)} into its own register ${r}.`];
    } else if (pcs[i] === 1) {
      const before = regs[i]!;
      regs[i] = apply(before, o);
      pcs[i] = 2;
      [action, code, note] = ['compute', `${r} ← ${r} ${OP_SIGN[o.op]} ${o.k}`, `${name} works out ${showRace(before)} ${OP_SIGN[o.op]} ${o.k} = ${showRace(regs[i]!)} in ${r}. The shared x is still ${showRace(x)}.`];
    } else {
      overwrites = lastStore > loadedAt[i]!;
      if (overwrites) lost++;
      const before = x;
      x = regs[i]!;
      pcs[i] = 3;
      lastStore = step;
      if (lock) holder = null;
      [action, code, note] = [
        'store',
        `x ← ${r}`,
        `${name} stores ${showRace(x)} in x${lock ? ' and releases the lock' : ''}.${overwrites ? ` x was changed to ${showRace(before)} after ${name} loaded it, and that change is now lost.` : ''}`,
      ];
    }
    rows.push({ step, thread: i, action, code, x, regs: regs.slice(), overwrites, note });
  };
  schedule.forEach(turn);
  // Threads left unfinished run to the end, lock holder first, then in number order.
  if (holder !== null) while (pcs[holder]! < 3) turn(holder);
  for (let i = 0; i < n; i++) while (pcs[i]! < 3) turn(i);

  const serial = raceSerial(start, ops);
  const outcomes = [...raceOutcomes(start, ops)].map(([value, ways]) => ({ value, ways, serial: serial.has(value) })).sort((a, b) => a.value - b.value);
  const total = outcomes.reduce((a, o) => a + o.ways, 0);
  const wrong = outcomes.reduce((a, o) => a + (o.serial ? 0 : o.ways), 0);
  const correct = serial.has(x);
  const list = [...serial].sort((a, b) => a - b).map(showRace).join(' or ');
  return {
    input,
    rows,
    final: x,
    outcomes,
    total,
    wrong,
    correct,
    lost,
    answer: `This schedule ends with x = ${showRace(x)}. One thread at a time gives ${list}, so it is ${correct ? 'a correct result' : 'wrong: an update was lost'}.`,
  };
}
