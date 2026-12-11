/**
 * Two-phase locking (2PL) run on a schedule such as "R1(A) W2(A) R1(B) C1 C2". Each operation is
 * tried in the order typed; a read needs a shared (S) lock and a write an exclusive (X) lock. A
 * transaction that cannot get its lock waits, and its later operations queue behind it until the
 * lock is released. Three versions: basic 2PL (a lock is released once the transaction has all the
 * locks it will ever need and no longer uses the item), strict 2PL (X locks kept until commit) and
 * rigorous 2PL (every lock kept until commit). Waits form a wait-for graph; a cycle is a deadlock.
 * Deterministic, no AI.
 */
import { parseSchedule, type Schedule, type TxnOp } from './txn';

export type TwoPlMode = 'basic' | 'strict' | 'rigorous';

export interface TwoPlInput {
  text: string;
  mode: TwoPlMode;
}

export interface TwoPlEvent {
  /** 1-based event number. */
  n: number;
  txn: number;
  kind: 'lock' | 'upgrade' | 'op' | 'wait' | 'unlock' | 'end' | 'deadlock';
  text: string;
  /** Lock table after the event, e.g. "A: X(T1) · B: S(T1, T2)". */
  locks: string;
  /** Lock holders after the event, by item. */
  held: { item: string; mode: 'S' | 'X'; txns: number[] }[];
  /** Wait-for edges after the event: [waiting transaction, transactions it waits for]. */
  waitFor: [number, number[]][];
}

export interface TwoPlResult {
  input: TwoPlInput;
  schedule: Schedule;
  events: TwoPlEvent[];
  /** Data operations, commits and aborts in the order they really ran. */
  executed: TxnOp[];
  /** Wait-for cycle when a deadlock stops the run, e.g. [1, 2, 1]. */
  deadlock: number[] | null;
  /** Transactions still waiting at the end without a deadlock. */
  stuck: number[];
  waits: number;
  /** Event number of each transaction's lock point (its last lock). */
  lockPoint: Record<number, number>;
  lines: string[];
  answer: string;
}

export const TWOPL_NAMES: Record<TwoPlMode, string> = { basic: 'Basic 2PL', strict: 'Strict 2PL', rigorous: 'Rigorous 2PL' };

type Lock = { mode: 'S' | 'X'; holders: Set<number> };

export function parseTwoPl(text: string, mode: TwoPlMode): { values?: TwoPlInput; error?: string } {
  const p = parseSchedule(text);
  if (p.error) return { error: p.error };
  return { values: { text: text.trim(), mode } };
}

export function solveTwoPl(input: TwoPlInput): TwoPlResult {
  const schedule = parseSchedule(input.text).schedule!;
  const { mode } = input;
  const locks = new Map<string, Lock>();
  const events: TwoPlEvent[] = [];
  const executed: TxnOp[] = [];
  const lockPoint: Record<number, number> = {};
  /** Operations of each transaction not yet run, in order. */
  const todo = new Map<number, TxnOp[]>(schedule.txns.map((t) => [t, schedule.ops.filter((o) => o.txn === t)]));
  /** Operations that arrived while their transaction was waiting. */
  const backlog = new Map<number, TxnOp[]>(schedule.txns.map((t) => [t, []]));
  const waiting: { txn: number; op: TxnOp; on: number[] }[] = [];
  let deadlock: number[] | null = null;
  let waits = 0;

  const table = () =>
    [...locks]
      .filter(([, l]) => l.holders.size)
      .sort((a, b) => a[0].localeCompare(b[0]))
      .map(([item, l]) => `${item}: ${l.mode}(${[...l.holders].sort((a, b) => a - b).map((t) => `T${t}`).join(', ')})`)
      .join(' · ') || 'no locks';
  const log = (txn: number, kind: TwoPlEvent['kind'], text: string) =>
    events.push({
      n: events.length + 1,
      txn,
      kind,
      text,
      locks: table(),
      held: [...locks]
        .filter(([, l]) => l.holders.size)
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([item, l]) => ({ item, mode: l.mode, txns: [...l.holders].sort((a, b) => a - b) })),
      waitFor: waiting.map((w) => [w.txn, [...w.on]]),
    });

  const holds = (t: number, item: string, need: 'S' | 'X') => {
    const l = locks.get(item);
    return !!l && l.holders.has(t) && (need === 'S' || l.mode === 'X');
  };
  /** True when a later operation of t still needs a lock it does not hold. */
  const growing = (t: number) => todo.get(t)!.some((o) => o.item !== null && !holds(t, o.item, o.kind === 'W' ? 'X' : 'S'));
  const release = (t: number, item: string) => {
    const l = locks.get(item)!;
    l.holders.delete(t);
    if (l.holders.size === 0) locks.delete(item);
  };
  /** Basic and strict 2PL let go of items that will not be used again once the lock point has passed. */
  const shrink = (t: number) => {
    if (mode === 'rigorous' || growing(t)) return;
    const later = new Set(todo.get(t)!.flatMap((o) => (o.item ? [o.item] : [])));
    const free = [...locks].filter(([item, l]) => l.holders.has(t) && !later.has(item) && (mode === 'basic' || l.mode === 'S')).map(([item]) => item);
    for (const item of free.sort()) {
      release(t, item);
      log(t, 'unlock', `T${t} unlocks ${item} (it holds every lock it needs and no longer uses ${item})`);
    }
  };

  /** Try one operation; false when the transaction must wait. */
  const attempt = (op: TxnOp): boolean => {
    const t = op.txn;
    if (op.item === null) {
      todo.get(t)!.shift();
      executed.push(op);
      const held = [...locks].filter(([, l]) => l.holders.has(t)).map(([item]) => item).sort();
      for (const item of held) release(t, item);
      log(t, 'end', `T${t} ${op.kind === 'C' ? 'commits' : 'aborts (its writes are undone)'}${held.length ? ` and releases ${held.join(', ')}` : ''}`);
      return true;
    }
    const need = op.kind === 'W' ? 'X' : 'S';
    const l = locks.get(op.item);
    if (!holds(t, op.item, need)) {
      const others = l ? [...l.holders].filter((h) => h !== t) : [];
      const blocked = need === 'X' ? others.length > 0 : !!l && l.mode === 'X' && others.length > 0;
      if (blocked) {
        waiting.push({ txn: t, op, on: others.sort((a, b) => a - b) });
        waits++;
        log(t, 'wait', `T${t} wants ${need === 'X' ? 'an X' : 'an S'} lock on ${op.item} for ${op.text} but ${others.map((h) => `T${h}`).join(', ')} hold${others.length === 1 ? 's' : ''} ${l!.mode === 'X' ? 'an X' : 'an S'} lock: T${t} waits`);
        return false;
      }
      if (l && l.holders.has(t)) {
        l.mode = 'X';
        log(t, 'upgrade', `T${t} upgrades its lock on ${op.item} from S to X`);
      } else if (l) {
        l.holders.add(t);
        log(t, 'lock', `T${t} gets an S lock on ${op.item} (shared with ${others.map((h) => `T${h}`).join(', ')})`);
      } else {
        locks.set(op.item, { mode: need, holders: new Set([t]) });
        log(t, 'lock', `T${t} gets ${need === 'X' ? 'an X' : 'an S'} lock on ${op.item}`);
      }
      lockPoint[t] = events.length;
    }
    todo.get(t)!.shift();
    executed.push(op);
    log(t, 'op', `${op.text} runs`);
    shrink(t);
    return true;
  };

  /** Wait-for cycle through t, if any. */
  const cycleFrom = (start: number): number[] | null => {
    const edges = new Map(waiting.map((w) => [w.txn, w.on]));
    const path: number[] = [];
    const visit = (t: number): number[] | null => {
      if (path.includes(t)) return [...path.slice(path.indexOf(t)), t];
      path.push(t);
      for (const nxt of edges.get(t) ?? []) {
        const c = visit(nxt);
        if (c) return c;
      }
      path.pop();
      return null;
    };
    return visit(start);
  };

  /** Run a transaction's queued operations until it waits again or has none left. */
  const drain = (t: number) => {
    const q = backlog.get(t)!;
    while (q.length && !deadlock) {
      const op = q.shift()!;
      if (!attempt(op)) {
        const c = cycleFrom(t);
        if (c) deadlock = c;
        return;
      }
      wake();
    }
  };
  /** After locks are released, the transactions that waited longest try again first. */
  function wake() {
    let again = true;
    while (again && !deadlock) {
      again = false;
      for (const w of [...waiting]) {
        const free = !w.on.some((h) => locks.get(w.op.item!)?.holders.has(h));
        if (!free) continue;
        waiting.splice(waiting.indexOf(w), 1);
        if (!attempt(w.op)) {
          waits--;
          const c = cycleFrom(w.txn);
          if (c) deadlock = c;
          return;
        }
        drain(w.txn);
        again = true;
        break;
      }
    }
  }

  for (const op of schedule.ops) {
    if (deadlock) break;
    const t = op.txn;
    if (waiting.some((w) => w.txn === t) || backlog.get(t)!.length) {
      backlog.get(t)!.push(op);
      continue;
    }
    if (!attempt(op)) {
      const c = cycleFrom(t);
      if (c) deadlock = c;
      continue;
    }
    wake();
  }
  if (deadlock) {
    const d = deadlock as number[];
    log(d[0]!, 'deadlock', `Deadlock: ${d.slice(0, -1).map((t, i) => `T${t} waits for T${d[i + 1]}`).join(', ')}. 2PL does not prevent deadlocks; a DBMS would abort one transaction (often the youngest, T${Math.max(...d)}) and restart it`);
  }
  const stuck = deadlock ? [] : waiting.map((w) => w.txn);

  const ran = executed.filter((o) => o.item !== null).map((o) => o.text);
  const lines = [
    `${TWOPL_NAMES[mode]}: ${mode === 'basic' ? 'a transaction may unlock an item once it holds every lock it will need and no longer uses the item' : mode === 'strict' ? 'S locks may go after the lock point; X locks are kept until commit or abort' : 'every lock is kept until commit or abort'}`,
    `Ran in this order: ${executed.map((o) => o.text).join(', ') || 'nothing'}`,
    waits ? `${waits} wait${waits === 1 ? '' : 's'} for a lock` : 'No transaction had to wait',
  ];
  if (deadlock) lines.push(`Deadlock: the wait-for graph has the cycle ${(deadlock as number[]).map((t) => `T${t}`).join(' → ')}, so the run stops`);
  else if (stuck.length) lines.push(`${stuck.map((t) => `T${t}`).join(', ')} still wait${stuck.length === 1 ? 's' : ''} at the end: the transaction holding the lock never commits`);
  else lines.push('Every operation ran. Locking in two phases makes the result conflict serializable');
  const answer = deadlock
    ? `${TWOPL_NAMES[mode]}: deadlock (${(deadlock as number[]).map((t) => `T${t}`).join(' → ')}) after ${ran.length} operation${ran.length === 1 ? '' : 's'}.`
    : stuck.length
      ? `${TWOPL_NAMES[mode]}: ${stuck.map((t) => `T${t}`).join(', ')} still waiting at the end.`
      : `${TWOPL_NAMES[mode]}: all ${executed.length} steps ran with ${waits} wait${waits === 1 ? '' : 's'}.`;
  return { input, schedule, events, executed, deadlock, stuck, waits, lockPoint, lines, answer };
}
