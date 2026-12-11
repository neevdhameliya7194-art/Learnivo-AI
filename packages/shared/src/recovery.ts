/**
 * Log-based crash recovery. A write-ahead log of start, update <T, X, old, new>, commit, abort
 * and checkpoint records ends at a crash. With immediate database modification, transactions
 * that committed after the last checkpoint are redone and those that did not commit are undone
 * (backwards, then redo forwards). With deferred modification nothing reached the database
 * before commit, so committed transactions are redone and the rest are simply ignored.
 * The value of every data item after recovery is worked out from the log.
 * Deterministic, no AI.
 */

export type RecoveryMode = 'immediate' | 'deferred';

export const RECOVERY_MODES: { id: RecoveryMode; name: string }[] = [
  { id: 'immediate', name: 'Immediate update (undo/redo)' },
  { id: 'deferred', name: 'Deferred update (redo only)' },
];

export type RecoveryRecord =
  | { kind: 'start'; tx: string }
  | { kind: 'commit'; tx: string }
  | { kind: 'abort'; tx: string }
  | { kind: 'update'; tx: string; item: string; old: number; value: number }
  | { kind: 'checkpoint'; active: string[] };

export interface RecoveryInput {
  mode: RecoveryMode;
  records: RecoveryRecord[];
}

export type RecoveryAction = 'redo' | 'undo' | 'none' | 'ignore';

export interface RecoveryTx {
  tx: string;
  /** Index of the start record, and of the commit or abort (null if it was still running at the crash). */
  start: number;
  end: number | null;
  outcome: 'committed' | 'aborted' | 'active';
  action: RecoveryAction;
  reason: string;
}

export interface RecoveryOp {
  /** Index of the log record acted on. */
  index: number;
  kind: 'undo' | 'redo';
  text: string;
}

export interface LogRecoveryResult {
  input: RecoveryInput;
  /** Index of the last checkpoint, or −1. */
  checkpoint: number;
  txs: RecoveryTx[];
  redo: string[];
  undo: string[];
  ops: RecoveryOp[];
  /** Value of each data item after recovery, in order of first appearance. */
  finals: { item: string; value: number; how: string }[];
  answer: string;
}

export const showRecovery = (x: number): string => (x < 0 ? `−${String(-x)}` : String(x));
export const recoveryRecordText = (r: RecoveryRecord): string =>
  r.kind === 'update' ? `<${r.tx}, ${r.item}, ${showRecovery(r.old)}, ${showRecovery(r.value)}>` : r.kind === 'checkpoint' ? `<checkpoint {${r.active.join(', ')}}>` : `<${r.tx} ${r.kind}>`;

const TX = /^T\d{1,3}$/;
const ITEM = /^[A-Za-z][A-Za-z0-9_]{0,11}$/;
const NUM = /^-?\d+(\.\d+)?$/;

export function parseRecovery(mode: RecoveryMode, text: string): { values?: RecoveryInput; error?: string } {
  const lines = text
    .split(/[\n;]/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return { error: 'Type the log, one record per line, like "T1 start" or "T1 A 100 50".' };
  if (lines.length > 40) return { error: `The log has ${lines.length} records; use at most 40.` };
  const records: RecoveryRecord[] = [];
  const state = new Map<string, 'running' | 'done'>();
  for (const [i, raw] of lines.entries()) {
    const where = `Line ${i + 1} ("${raw}")`;
    const parts = raw
      .replace(/[<>{}()]/g, ' ')
      .replace(/,/g, ' ')
      .replace(/−/g, '-')
      .split(/\s+/)
      .filter(Boolean);
    const low = parts.map((p) => p.toLowerCase());
    if (low[0] === 'checkpoint') {
      const active = parts.slice(1).map((p) => p.toUpperCase());
      for (const a of active) if (!TX.test(a)) return { error: `${where}: "${a}" is not a transaction name like T1.` };
      const running = [...state].filter(([, s]) => s === 'running').map(([t]) => t);
      const listed = [...new Set(active)];
      if (listed.length !== running.length || listed.some((t) => !running.includes(t)))
        return { error: `${where}: the checkpoint must list the transactions running at that point (${running.length ? running.join(', ') : 'none'}).` };
      records.push({ kind: 'checkpoint', active: running });
      continue;
    }
    let tx: string;
    let rest: string[];
    if (low[0] === 'start' && parts.length === 2) {
      tx = parts[1]!.toUpperCase();
      rest = ['start'];
    } else {
      tx = (parts[0] ?? '').toUpperCase();
      rest = parts.slice(1);
    }
    if (!TX.test(tx)) return { error: `${where}: start with a transaction name like T1, or the word checkpoint.` };
    const s = state.get(tx);
    if (rest.length === 1 && rest[0]!.toLowerCase() === 'start') {
      if (s) return { error: `${where}: ${tx} has already started.` };
      if (state.size >= 9) return { error: 'Use at most 9 transactions.' };
      state.set(tx, 'running');
      records.push({ kind: 'start', tx });
      continue;
    }
    if (!s) return { error: `${where}: ${tx} has no start record before this.` };
    if (s === 'done') return { error: `${where}: ${tx} has already committed or aborted.` };
    if (rest.length === 1 && (rest[0]!.toLowerCase() === 'commit' || rest[0]!.toLowerCase() === 'abort')) {
      state.set(tx, 'done');
      records.push({ kind: rest[0]!.toLowerCase() as 'commit' | 'abort', tx });
      continue;
    }
    if (rest.length === 3) {
      const [item, o, v] = rest as [string, string, string];
      if (!ITEM.test(item)) return { error: `${where}: "${item}" is not a data item name like A or balance.` };
      if (!NUM.test(o) || !NUM.test(v)) return { error: `${where}: the old and new values must be numbers.` };
      records.push({ kind: 'update', tx, item: item.toUpperCase(), old: Number(o), value: Number(v) });
      continue;
    }
    return { error: `${where}: write "T1 start", "T1 A 100 50" (item, old value, new value), "T1 commit", "T1 abort" or "checkpoint T1 T2".` };
  }
  return { values: { mode, records } };
}

export function solveRecovery(input: RecoveryInput): LogRecoveryResult {
  const { mode, records } = input;
  let checkpoint = -1;
  records.forEach((r, i) => {
    if (r.kind === 'checkpoint') checkpoint = i;
  });
  const txs: RecoveryTx[] = [];
  records.forEach((r, i) => {
    if (r.kind === 'start') txs.push({ tx: r.tx, start: i, end: null, outcome: 'active', action: 'none', reason: '' });
    if (r.kind === 'commit' || r.kind === 'abort') {
      const t = txs.find((x) => x.tx === r.tx)!;
      t.end = i;
      t.outcome = r.kind === 'commit' ? 'committed' : 'aborted';
    }
  });
  for (const t of txs) {
    const finishedBefore = t.end !== null && t.end < checkpoint;
    if (finishedBefore) {
      t.action = 'none';
      t.reason = t.outcome === 'committed' ? 'committed before the checkpoint, so its changes are already on disk' : 'aborted before the checkpoint, so its rollback is already on disk';
    } else if (t.outcome === 'committed') {
      t.action = 'redo';
      t.reason = `has a commit record after the ${checkpoint >= 0 ? 'checkpoint' : 'start of the log'}`;
    } else if (mode === 'deferred') {
      t.action = 'ignore';
      t.reason = t.outcome === 'aborted' ? 'aborted; with deferred update it never wrote to the database' : 'no commit record; with deferred update it never wrote to the database';
    } else {
      t.action = 'undo';
      t.reason = t.outcome === 'aborted' ? 'aborted; undoing it again restores the old values safely' : 'no commit or abort record: it was running at the crash';
    }
  }
  const act = (tx: string) => txs.find((t) => t.tx === tx)!.action;
  const ops: RecoveryOp[] = [];
  const db = new Map<string, { value: number; how: string }>();
  const order: string[] = [];
  const touch = (item: string) => {
    if (!order.includes(item)) order.push(item);
  };
  // What the stable database holds before recovery starts, as far as the log can tell.
  const seen = new Set<string>();
  records.forEach((r, i) => {
    if (r.kind !== 'update') return;
    touch(r.item);
    const t = txs.find((x) => x.tx === r.tx)!;
    const firstByTx = !seen.has(`${r.tx}|${r.item}`);
    seen.add(`${r.tx}|${r.item}`);
    // A rollback restores the value from before the transaction's first write of the item.
    if (t.action === 'none' && t.outcome === 'aborted') {
      if (firstByTx) db.set(r.item, { value: r.old, how: `${r.tx} was rolled back before the checkpoint` });
    } else if (t.action === 'none' || (mode === 'immediate' && i < checkpoint)) db.set(r.item, { value: r.value, how: `written by ${r.tx} before the checkpoint` });
    else if (!db.has(r.item)) db.set(r.item, { value: r.old, how: `unchanged: the old value in ${r.tx}'s first update` });
  });
  // Undo pass: backwards from the crash, restoring old values of the losers.
  if (mode === 'immediate') {
    for (let i = records.length - 1; i >= 0; i--) {
      const r = records[i]!;
      if (r.kind === 'update' && act(r.tx) === 'undo') {
        db.set(r.item, { value: r.old, how: `restored by undoing ${r.tx}` });
        ops.push({ index: i, kind: 'undo', text: `Undo ${recoveryRecordText(r)}: ${r.item} = ${showRecovery(r.old)}` });
      }
    }
  }
  // Redo pass: forwards, writing new values of the winners.
  records.forEach((r, i) => {
    if (r.kind !== 'update' || act(r.tx) !== 'redo') return;
    // Immediate update: changes before the checkpoint were already forced to disk.
    if (mode === 'immediate' && i < checkpoint) return;
    db.set(r.item, { value: r.value, how: `redone from ${r.tx}` });
    ops.push({ index: i, kind: 'redo', text: `Redo ${recoveryRecordText(r)}: ${r.item} = ${showRecovery(r.value)}` });
  });
  const redo = txs.filter((t) => t.action === 'redo').map((t) => t.tx);
  const undo = txs.filter((t) => t.action === 'undo').map((t) => t.tx);
  const none = txs.filter((t) => t.action === 'none').map((t) => t.tx);
  const ignore = txs.filter((t) => t.action === 'ignore').map((t) => t.tx);
  const list = (xs: string[]) => (xs.length ? xs.join(', ') : 'none');
  const parts = [`Redo ${list(redo)}`];
  if (mode === 'immediate') parts.push(`undo ${list(undo)}`);
  else parts.push(`ignore ${list(ignore)}`);
  if (none.length) parts.push(`nothing for ${none.join(', ')} (finished before the checkpoint)`);
  return {
    input,
    checkpoint,
    txs,
    redo,
    undo,
    ops,
    finals: order.map((item) => ({ item, ...db.get(item)! })),
    answer: `${parts.join('; ')}.`,
  };
}
