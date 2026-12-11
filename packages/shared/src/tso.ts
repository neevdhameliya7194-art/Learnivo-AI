/**
 * Timestamp-ordering concurrency control: run a schedule of reads, writes and commits under the
 * basic protocol or with the Thomas write rule, keeping the read and write timestamps of every data
 * item, and roll back a transaction whose operation arrives too late. Deterministic, no AI.
 *
 * Model (stated on the page): each transaction gets its timestamp when it starts and keeps it; a
 * rolled-back transaction's later operations are skipped (a real system would restart it with a new
 * timestamp). Commits do not change any timestamp.
 */

export type TsoMode = 'basic' | 'thomas';

export interface TsoOp {
  kind: 'R' | 'W' | 'C';
  t: number;
  item: string;
  text: string;
}

export interface TsoInput {
  ops: TsoOp[];
  /** Transaction numbers, oldest first. TS(T) is the position in this list, from 1. */
  order: number[];
  mode: TsoMode;
}

export type TsoOutcome = 'run' | 'ignored' | 'rejected' | 'skipped' | 'commit' | 'no-commit';

export interface TsoRow {
  step: number;
  op: TsoOp;
  outcome: TsoOutcome;
  note: string;
  /** Item timestamps after this step. */
  rts: Record<string, number>;
  wts: Record<string, number>;
}

export interface TsoResult {
  input: TsoInput;
  ts: Record<number, number>;
  items: string[];
  rows: TsoRow[];
  rolledBack: { t: number; step: number }[];
  ignored: number;
  ran: number;
  total: number;
  answer: string;
}

export const TSO_MAX_OPS = 30;

export function parseTso(scheduleText: string, orderText: string, mode: TsoMode): { values?: TsoInput; error?: string } {
  const tokens = scheduleText.replace(/\(\s*/g, '(').replace(/\s*\)/g, ')').split(/[\s,;]+/).filter(Boolean);
  if (tokens.length === 0) return { error: 'Type a schedule such as R1(A) W2(A) R2(B) W1(B).' };
  if (tokens.length > TSO_MAX_OPS) return { error: `Use at most ${TSO_MAX_OPS} operations.` };
  const ops: TsoOp[] = [];
  const committed = new Set<number>();
  for (const tok of tokens) {
    const rw = /^([RrWw])([1-9])\(\s*([A-Za-z][A-Za-z0-9]{0,5})\s*\)$/.exec(tok);
    const c = /^[Cc]([1-9])$/.exec(tok);
    if (!rw && !c) return { error: `"${tok}" is not an operation. Write reads as R1(A), writes as W1(A) and commits as C1.` };
    const t = Number(rw ? rw[2] : c![1]);
    const kind = rw ? (rw[1]!.toUpperCase() as 'R' | 'W') : 'C';
    const item = rw ? rw[3]!.toUpperCase() : '';
    const text = rw ? `${kind}${t}(${item})` : `C${t}`;
    if (committed.has(t)) return { error: `T${t} has already committed, so it cannot run ${text}.` };
    if (kind === 'C') committed.add(t);
    ops.push({ kind, t, item, text });
  }
  const used = [...new Set(ops.map((o) => o.t))];
  if (used.length > 6) return { error: 'Use at most 6 transactions.' };
  let order: number[];
  const words = orderText.split(/[\s,;<>→-]+/).filter(Boolean);
  if (words.length === 0) order = [...used].sort((a, b) => a - b);
  else {
    order = [];
    for (const w of words) {
      const m = /^[Tt]?([1-9])$/.exec(w);
      if (!m) return { error: `"${w}" is not a transaction: write the order as T1 T2 T3.` };
      const t = Number(m[1]);
      if (!used.includes(t)) return { error: `T${t} is in the timestamp order but not in the schedule.` };
      if (order.includes(t)) return { error: `T${t} appears twice in the timestamp order.` };
      order.push(t);
    }
    const missing = used.find((t) => !order.includes(t));
    if (missing !== undefined) return { error: `The timestamp order must list every transaction once: T${missing} is missing.` };
  }
  return { values: { ops, order, mode } };
}

export function solveTso(input: TsoInput): TsoResult {
  const ts: Record<number, number> = {};
  input.order.forEach((t, i) => (ts[t] = i + 1));
  const items = [...new Set(input.ops.filter((o) => o.kind !== 'C').map((o) => o.item))].sort();
  const rts: Record<string, number> = {};
  const wts: Record<string, number> = {};
  for (const x of items) rts[x] = wts[x] = 0;
  const aborted = new Map<number, number>();
  const rows: TsoRow[] = [];
  let ignored = 0;
  let ran = 0;
  input.ops.forEach((op, k) => {
    const step = k + 1;
    const T = `T${op.t}`;
    const me = ts[op.t]!;
    let outcome: TsoOutcome;
    let note: string;
    const gone = aborted.get(op.t);
    if (gone !== undefined) {
      outcome = op.kind === 'C' ? 'no-commit' : 'skipped';
      note = op.kind === 'C' ? `${op.text}: ${T} was rolled back at step ${gone}, so it cannot commit.` : `${op.text}: ${T} was rolled back at step ${gone}, so this operation does not run.`;
    } else if (op.kind === 'C') {
      outcome = 'commit';
      note = `${op.text}: ${T} commits. Timestamps do not change.`;
    } else if (op.kind === 'R') {
      const w = wts[op.item]!;
      if (me < w) {
        outcome = 'rejected';
        aborted.set(op.t, step);
        note = `${op.text}: TS(${T}) = ${me} < W-TS(${op.item}) = ${w}. ${T} would read a value written by a younger transaction, so ${T} is rolled back.`;
      } else {
        outcome = 'run';
        const before = rts[op.item]!;
        rts[op.item] = Math.max(before, me);
        note = `${op.text}: TS(${T}) = ${me} ≥ W-TS(${op.item}) = ${w}, so the read runs; R-TS(${op.item}) ${before >= me ? `stays ${before}` : `becomes ${me}`} (max(${before}, ${me})).`;
      }
    } else {
      const r = rts[op.item]!;
      const w = wts[op.item]!;
      if (me < r) {
        outcome = 'rejected';
        aborted.set(op.t, step);
        note = `${op.text}: TS(${T}) = ${me} < R-TS(${op.item}) = ${r}. A younger transaction has already read ${op.item}, so ${T} is rolled back.`;
      } else if (me < w && input.mode === 'basic') {
        outcome = 'rejected';
        aborted.set(op.t, step);
        note = `${op.text}: TS(${T}) = ${me} < W-TS(${op.item}) = ${w}. A younger transaction has already written ${op.item}, so ${T} is rolled back.`;
      } else if (me < w) {
        outcome = 'ignored';
        ignored++;
        note = `${op.text}: TS(${T}) = ${me} ≥ R-TS(${op.item}) = ${r} but < W-TS(${op.item}) = ${w}. The write is obsolete, so the Thomas write rule ignores it and ${T} carries on.`;
      } else {
        outcome = 'run';
        wts[op.item] = me;
        note = `${op.text}: TS(${T}) = ${me} ≥ R-TS(${op.item}) = ${r} and ≥ W-TS(${op.item}) = ${w}, so the write runs; W-TS(${op.item}) becomes ${me}.`;
      }
    }
    if (outcome === 'run') ran++;
    rows.push({ step, op, outcome, note, rts: { ...rts }, wts: { ...wts } });
  });

  const rolledBack = [...aborted.entries()].map(([t, step]) => ({ t, step })).sort((a, b) => a.step - b.step);
  const total = input.ops.filter((o) => o.kind !== 'C').length;
  const finish = input.order.filter((t) => !aborted.has(t));
  const ign = ignored ? ` ${ignored} obsolete write${ignored === 1 ? ' was' : 's were'} ignored.` : '';
  let answer: string;
  if (rolledBack.length === 0) {
    answer = `Every operation is allowed${ignored ? ' or safely ignored' : ''}: the schedule is ${ignored ? 'view ' : 'conflict '}equivalent to the serial order ${input.order.map((t) => `T${t}`).join(' → ')}.${ign}`;
  } else {
    const rb = rolledBack.map((x) => `T${x.t} is rolled back at step ${x.step} (${input.ops[x.step - 1]!.text})`).join('; ');
    answer = `${rb}. ${ran} of ${total} reads and writes run${finish.length ? `; ${finish.map((t) => `T${t}`).join(', ')} ${finish.length === 1 ? 'finishes' : 'finish'}` : ''}.${ign}`;
  }
  return { input, ts, items, rows, rolledBack, ignored, ran, total, answer };
}
