/**
 * DBMS transactions lab: a schedule such as "R1(A) W2(A) C1 C2" is checked for conflict
 * serializability (precedence graph), view serializability, and recoverability (recoverable,
 * cascadeless, strict), with the operations that decide each answer. On the device; no AI.
 */

export const TXN_LIMITS = { ops: 40, txns: 6 } as const;

export interface TxnOp {
  kind: 'R' | 'W' | 'C' | 'A';
  txn: number;
  /** Null for commit and abort. */
  item: string | null;
  /** 1-based position in the schedule. */
  step: number;
  text: string;
}

export interface Schedule {
  ops: TxnOp[];
  /** Transaction numbers in order of first appearance. */
  txns: number[];
  items: string[];
}

export function parseSchedule(text: string): { schedule?: Schedule; error?: string } {
  const tidy = text.replace(/\s*[([]\s*/g, '(').replace(/\s*[)\]]/g, ')').replace(/\s*:\s*/g, ':');
  const parts = tidy.split(/[\s,;]+/).filter(Boolean);
  if (!parts.length) return { error: 'Type a schedule, for example R1(A) W1(A) R2(A) W2(A) C1 C2.' };
  if (parts.length > TXN_LIMITS.ops) return { error: `Use at most ${TXN_LIMITS.ops} operations.` };
  const ops: TxnOp[] = [];
  const done = new Map<number, string>();
  for (const p of parts) {
    const rw = /^([RW])_?(\d+)\(([A-Za-z]\w*)\)$/i.exec(p) ?? /^T(\d+):([RW])\(([A-Za-z]\w*)\)$/i.exec(p);
    const end = /^(C|COMMIT|A|ABORT)_?(\d+)$/i.exec(p) ?? /^T(\d+):(COMMIT|ABORT|C|A)$/i.exec(p);
    let op: TxnOp;
    if (rw) {
      const tFirst = /^\d+$/.test(rw[1]!);
      const kind = (tFirst ? rw[2]! : rw[1]!).toUpperCase() as 'R' | 'W';
      const txn = Number(tFirst ? rw[1] : rw[2]);
      op = { kind, txn, item: rw[3]!.toUpperCase(), step: ops.length + 1, text: `${kind}${txn}(${rw[3]!.toUpperCase()})` };
    } else if (end) {
      const tFirst = /^\d+$/.test(end[1]!);
      const kind = (tFirst ? end[2]! : end[1]!)[0]!.toUpperCase() as 'C' | 'A';
      const txn = Number(tFirst ? end[1] : end[2]);
      op = { kind, txn, item: null, step: ops.length + 1, text: `${kind === 'C' ? 'Commit' : 'Abort'} T${txn}` };
    } else {
      return { error: `"${p}" is not an operation. Write a read as R1(A), a write as W2(B), a commit as C1 and an abort as A1.` };
    }
    if (op.txn < 1 || op.txn > 99) return { error: `"${p}": transaction numbers go from 1 to 99.` };
    if (done.has(op.txn)) return { error: `T${op.txn} has already ${done.get(op.txn)} (step ${ops.findIndex((o) => o.txn === op.txn && o.item === null) + 1}), so ${p} cannot come after it.` };
    if (op.item === null) done.set(op.txn, op.kind === 'C' ? 'committed' : 'aborted');
    ops.push(op);
  }
  const txns = [...new Set(ops.map((o) => o.txn))];
  if (txns.length > TXN_LIMITS.txns) return { error: `Use at most ${TXN_LIMITS.txns} transactions.` };
  if (!ops.some((o) => o.item !== null)) return { error: 'The schedule has no read or write yet.' };
  return { schedule: { ops, txns, items: [...new Set(ops.flatMap((o) => (o.item ? [o.item] : [])))] } };
}

/** One row per step with the operation under its own transaction. */
export function scheduleTable(s: Schedule): { header: string[]; rows: string[][] } {
  return { header: ['#', ...s.txns.map((t) => `T${t}`)], rows: s.ops.map((o) => [String(o.step), ...s.txns.map((t) => (t === o.txn ? (o.item ? `${o.kind}(${o.item})` : o.kind === 'C' ? 'commit' : 'abort') : '·'))]) };
}

export interface PrecedenceEdge {
  from: number;
  to: number;
  /** The first pair of conflicting operations that gives this edge. */
  reason: string;
}

export interface SerialResult {
  /** Transactions the serializability tests look at (aborted ones are left out). */
  considered: number[];
  aborted: number[];
  edges: PrecedenceEdge[];
  /** e.g. [1, 2, 1] when the graph has a cycle. */
  cycle: number[] | null;
  conflictSerializable: boolean;
  /** Serial orders the schedule is conflict-equivalent to (up to 6 are listed). */
  conflictOrders: number[][];
  conflictOrderCount: number;
  viewSerializable: boolean;
  /** A serial order that is view-equivalent, when one exists. */
  viewOrder: number[] | null;
  /** Reads of the schedule: which write each one sees ("initial" = the value before the schedule). */
  readsFrom: string[];
  finalWrites: string[];
  /** Writes of an item by a transaction that has not read it. */
  blindWrites: string[];
}

const conflicts = (a: TxnOp, b: TxnOp) => a.txn !== b.txn && a.item !== null && a.item === b.item && (a.kind === 'W' || b.kind === 'W');

function permutations(list: number[]): number[][] {
  if (list.length <= 1) return [list];
  return list.flatMap((x, i) => permutations([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest]));
}

/** Read-from relation and final writes of a sequence of data operations, as comparable strings. */
function view(ops: readonly TxnOp[]): { reads: string[]; finals: string[] } {
  const last = new Map<string, number>();
  const seen = new Map<string, number>();
  const reads: string[] = [];
  for (const o of ops) {
    if (!o.item) continue;
    if (o.kind === 'R') {
      const key = `${o.txn}:${o.item}`;
      const nth = (seen.get(key) ?? 0) + 1;
      seen.set(key, nth);
      // A transaction's own earlier write does not depend on the interleaving, so only the writer is recorded.
      reads.push(`T${o.txn} read ${nth} of ${o.item} ← ${last.has(o.item) ? `T${last.get(o.item)}` : 'initial'}`);
    } else last.set(o.item, o.txn);
  }
  return { reads: reads.sort(), finals: [...last].map(([item, t]) => `${item} ← T${t}`).sort() };
}

export function analyseSerializability(s: Schedule): SerialResult {
  const aborted = s.ops.filter((o) => o.kind === 'A').map((o) => o.txn);
  const considered = s.txns.filter((t) => !aborted.includes(t));
  const data = s.ops.filter((o) => o.item !== null && considered.includes(o.txn));
  const edges: PrecedenceEdge[] = [];
  for (let i = 0; i < data.length; i++) {
    for (let j = i + 1; j < data.length; j++) {
      const a = data[i]!;
      const b = data[j]!;
      if (!conflicts(a, b) || edges.some((e) => e.from === a.txn && e.to === b.txn)) continue;
      edges.push({ from: a.txn, to: b.txn, reason: `${a.text} (step ${a.step}) comes before ${b.text} (step ${b.step})` });
    }
  }
  // A cycle, by depth-first search.
  let cycle: number[] | null = null;
  const state = new Map<number, 0 | 1 | 2>();
  const path: number[] = [];
  const visit = (t: number): boolean => {
    state.set(t, 1);
    path.push(t);
    for (const e of edges) {
      if (e.from !== t) continue;
      if (state.get(e.to) === 1) {
        cycle = [...path.slice(path.indexOf(e.to)), e.to];
        return true;
      }
      if (!state.get(e.to) && visit(e.to)) return true;
    }
    path.pop();
    state.set(t, 2);
    return false;
  };
  for (const t of considered) if (!state.get(t) && visit(t)) break;

  const perms = permutations(considered);
  const orders = cycle ? [] : perms.filter((p) => edges.every((e) => p.indexOf(e.from) < p.indexOf(e.to)));
  const mine = view(data);
  let viewOrder: number[] | null = orders[0] ?? null;
  if (!viewOrder) {
    for (const p of perms) {
      const serial = view(p.flatMap((t) => data.filter((o) => o.txn === t)));
      if (serial.reads.join('|') === mine.reads.join('|') && serial.finals.join('|') === mine.finals.join('|')) {
        viewOrder = p;
        break;
      }
    }
  }
  const blindWrites: string[] = [];
  data.forEach((o, i) => {
    if (o.kind === 'W' && !data.slice(0, i).some((p) => p.txn === o.txn && p.item === o.item && p.kind === 'R')) blindWrites.push(o.text);
  });
  return {
    considered,
    aborted,
    edges,
    cycle,
    conflictSerializable: !cycle,
    conflictOrders: orders.slice(0, 6),
    conflictOrderCount: orders.length,
    viewSerializable: viewOrder !== null,
    viewOrder,
    readsFrom: mine.reads,
    finalWrites: mine.finals,
    blindWrites,
  };
}

export interface RecoveryResult {
  /** False when the schedule has no commit, so nothing can be said. */
  classified: boolean;
  recoverable: boolean;
  cascadeless: boolean;
  strict: boolean;
  /** Strongest class that holds. */
  level: 'Strict' | 'Cascadeless' | 'Recoverable' | 'Not recoverable' | 'Not classified';
  reasons: string[];
}

export function analyseRecovery(s: Schedule): RecoveryResult {
  if (!s.ops.some((o) => o.kind === 'C')) {
    return { classified: false, recoverable: false, cascadeless: false, strict: false, level: 'Not classified', reasons: ['Add the commits (C1, C2, …) to see whether the schedule is recoverable, cascadeless or strict: these depend on when each transaction commits.'] };
  }
  const endOf = (t: number) => s.ops.find((o) => o.txn === t && o.item === null) ?? null;
  const reasons: string[] = [];
  let recoverable = true;
  let cascadeless = true;
  let strict = true;
  /** The latest write of each item by a transaction that has not finished by aborting. */
  const lastWrite = new Map<string, TxnOp>();
  for (const o of s.ops) {
    if (o.kind === 'A') {
      for (const [item, w] of lastWrite) if (w.txn === o.txn) lastWrite.delete(item);
      continue;
    }
    if (!o.item) continue;
    const w = lastWrite.get(o.item);
    if (w && w.txn !== o.txn) {
      const wEnd = endOf(w.txn);
      const open = !wEnd || wEnd.step > o.step;
      if (open) {
        if (strict) reasons.push(`Not strict: ${o.text} (step ${o.step}) ${o.kind === 'R' ? 'reads' : 'overwrites'} ${o.item} written by T${w.txn} (step ${w.step}) before T${w.txn} has committed or aborted.`);
        strict = false;
        if (o.kind === 'R') {
          if (cascadeless) reasons.push(`Not cascadeless: ${o.text} (step ${o.step}) is a dirty read of ${o.item} from T${w.txn}, which has not committed yet. If T${w.txn} aborts, T${o.txn} must be rolled back too.`);
          cascadeless = false;
          const rEnd = endOf(o.txn);
          if (rEnd?.kind === 'C' && (!wEnd || wEnd.kind === 'A' || wEnd.step > rEnd.step)) {
            if (recoverable) reasons.push(`Not recoverable: T${o.txn} commits (step ${rEnd.step}) after reading ${o.item} from T${w.txn}, ${!wEnd ? `but T${w.txn} never commits` : wEnd.kind === 'A' ? `but T${w.txn} then aborts (step ${wEnd.step})` : `before T${w.txn} commits (step ${wEnd.step})`}. A committed transaction cannot be undone.`);
            recoverable = false;
          }
        }
      }
    }
    if (o.kind === 'W') lastWrite.set(o.item, o);
  }
  if (!recoverable) cascadeless = false;
  if (!cascadeless) strict = false;
  if (strict) reasons.push('Strict: no transaction reads or overwrites an item until the transaction that last wrote it has committed or aborted. Strict schedules are also cascadeless and recoverable.');
  else if (cascadeless) reasons.push('Cascadeless: every read sees only committed data, so an abort never forces another transaction to roll back. Cascadeless schedules are also recoverable.');
  else if (recoverable) reasons.push('Recoverable: every transaction commits only after the transactions it read from have committed.');
  return { classified: true, recoverable, cascadeless, strict, level: strict ? 'Strict' : cascadeless ? 'Cascadeless' : recoverable ? 'Recoverable' : 'Not recoverable', reasons };
}

export const showOrder = (order: readonly number[]) => order.map((t) => `T${t}`).join(' → ');

export const SCHEDULE_EXAMPLES = [
  { label: 'Serializable', text: 'R1(A) W1(A) R2(A) W2(A) R1(B) W1(B) R2(B) W2(B) C1 C2' },
  { label: 'Lost update (cycle)', text: 'R1(A) R2(A) W1(A) W2(A) C1 C2' },
  { label: 'View but not conflict', text: 'R1(A) W2(A) W1(A) W3(A) C1 C2 C3' },
  { label: 'Not recoverable', text: 'R1(A) W1(A) R2(A) W2(A) C2 C1' },
] as const;
