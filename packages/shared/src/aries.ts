/**
 * ARIES crash recovery in its three passes, on a small write-ahead log:
 *   Analysis: start at the last checkpoint (which holds the transaction table and the dirty page
 *   table), scan forward, add transactions and their lastLSN, add a page to the dirty page table
 *   with recLSN = the first LSN that dirtied it, mark commits, drop ended transactions.
 *   Redo: from the smallest recLSN, repeat history: an update is redone unless its page is not
 *   dirty, its LSN is below the page's recLSN, or the page on disk already has pageLSN ≥ LSN.
 *   Undo: roll back every loser (no commit) from its lastLSN backwards along prevLSN, writing a
 *   compensation log record (CLR) with undoNextLSN for each update and an end record at the start.
 * Deterministic, no AI.
 */

export const ARIES_LIMITS = { maxRecords: 40 } as const;

export type AriesKind = 'update' | 'commit' | 'abort' | 'end' | 'checkpoint';

export interface AriesRecord {
  lsn: number;
  kind: AriesKind;
  txn?: string;
  page?: string;
}

export interface AriesInput {
  log: AriesRecord[];
  /** pageLSN of each page on disk at the crash (missing = 0, never written). */
  disk: Record<string, number>;
}

export interface TxnEntry {
  txn: string;
  lastLsn: number;
  status: 'running' | 'committed' | 'aborting';
}

export interface AnalysisRow {
  lsn: number;
  note: string;
}

export interface RedoRow {
  lsn: number;
  txn: string;
  page: string;
  redone: boolean;
  reason: string;
}

export interface UndoRow {
  /** LSN of the record written during undo. */
  lsn: number;
  kind: 'CLR' | 'end';
  txn: string;
  /** For a CLR: the update it undoes, its page and the undoNextLSN (0 = none). */
  undoes?: number;
  page?: string;
  undoNext?: number;
}

export interface AriesResult {
  input: AriesInput;
  checkpoint: number | null;
  /** Records that come before or at the checkpoint, as the checkpoint stores them. */
  atCheckpoint: { txns: TxnEntry[]; dirty: { page: string; recLsn: number }[] };
  analysis: AnalysisRow[];
  txns: TxnEntry[];
  dirty: { page: string; recLsn: number }[];
  losers: string[];
  redoLsn: number | null;
  redo: RedoRow[];
  undo: UndoRow[];
  /** pageLSN of every page after recovery. */
  pages: { page: string; before: number; after: number }[];
  answer: string;
}

const KINDS: AriesKind[] = ['update', 'commit', 'abort', 'end', 'checkpoint'];

export function parseAries(logText: string, diskText: string): { values?: AriesInput; error?: string } {
  const lines = logText
    .replace(/\r/g, '')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);
  if (!lines.length) return { error: 'Type the log, one record per line, such as 10 T1 update P1.' };
  if (lines.length > ARIES_LIMITS.maxRecords) return { error: `Use at most ${ARIES_LIMITS.maxRecords} log records.` };
  const log: AriesRecord[] = [];
  for (const [i, line] of lines.entries()) {
    const w = line.split(/[\s,]+/);
    const lsn = Number(w[0]);
    if (!Number.isInteger(lsn) || lsn < 1) return { error: `Line ${i + 1}: start with the LSN, a whole number such as 10.` };
    if (log.length && lsn <= log[log.length - 1]!.lsn) return { error: `Line ${i + 1}: LSN ${lsn} must be larger than the LSN before it.` };
    if (w[1]?.toLowerCase() === 'checkpoint') {
      if (w.length > 2) return { error: `Line ${i + 1}: write a checkpoint as just "${lsn} checkpoint".` };
      log.push({ lsn, kind: 'checkpoint' });
      continue;
    }
    const txn = w[1];
    const kind = w[2]?.toLowerCase() as AriesKind | undefined;
    if (!txn || !/^T\d{1,3}$/i.test(txn)) return { error: `Line ${i + 1}: name the transaction T1, T2… after the LSN, or write "${lsn} checkpoint".` };
    if (!kind || !KINDS.includes(kind) || kind === 'checkpoint') return { error: `Line ${i + 1}: the record must be update, commit, abort or end.` };
    const t = txn.toUpperCase();
    if (kind === 'update') {
      const page = w[3];
      if (!page || !/^[A-Za-z]\w{0,5}$/.test(page) || w.length > 4) return { error: `Line ${i + 1}: an update names one page, such as ${lsn} ${t} update P1.` };
      log.push({ lsn, kind, txn: t, page: page.toUpperCase() });
    } else {
      if (w.length > 3) return { error: `Line ${i + 1}: ${kind} takes no page.` };
      log.push({ lsn, kind, txn: t });
    }
  }
  const pages = new Set(log.filter((r) => r.page).map((r) => r.page!));
  const disk: Record<string, number> = {};
  const parts = diskText.split(/[,;\n]+/).map((x) => x.trim()).filter(Boolean);
  for (const part of parts) {
    const m = /^([A-Za-z]\w{0,5})\s*[:=@ ]\s*(\d+)$/.exec(part);
    if (!m) return { error: `"${part}" should be a page and its pageLSN on disk, such as P1 20.` };
    const page = m[1]!.toUpperCase();
    if (!pages.has(page)) return { error: `Page ${page} is not updated anywhere in the log.` };
    if (page in disk) return { error: `Page ${page} is listed twice.` };
    disk[page] = Number(m[2]);
  }
  // Within one transaction: nothing after end, nothing but end after commit.
  const state = new Map<string, string>();
  for (const r of log) {
    if (!r.txn) continue;
    const s = state.get(r.txn);
    if (s === 'end') return { error: `${r.txn} has a record at LSN ${r.lsn} after its end record.` };
    if (s === 'commit' && r.kind !== 'end') return { error: `${r.txn} has ${r.kind === 'commit' ? 'a' : 'an'} ${r.kind} at LSN ${r.lsn} after it committed.` };
    if (s === 'abort' && r.kind === 'commit') return { error: `${r.txn} cannot commit after it aborted.` };
    if (r.kind !== 'update') state.set(r.txn, r.kind);
  }
  return { values: { log, disk } };
}

export function solveAries(input: AriesInput): AriesResult {
  const { log, disk } = input;
  const prev = new Map<number, number>();
  const last = new Map<string, number>();
  for (const r of log)
    if (r.txn) {
      prev.set(r.lsn, last.get(r.txn) ?? 0);
      last.set(r.txn, r.lsn);
    }

  const cpIndex = log.map((r) => r.kind).lastIndexOf('checkpoint');
  const checkpoint = cpIndex >= 0 ? log[cpIndex]!.lsn : null;
  const tt = new Map<string, TxnEntry>();
  const dpt = new Map<string, number>();
  const apply = (r: AriesRecord): string => {
    if (r.kind === 'checkpoint') return 'Checkpoint.';
    const t = r.txn!;
    const had = tt.has(t);
    if (r.kind === 'end') {
      tt.delete(t);
      return `${t} ended: removed from the transaction table.`;
    }
    const entry = tt.get(t) ?? { txn: t, lastLsn: r.lsn, status: 'running' as const };
    entry.lastLsn = r.lsn;
    if (r.kind === 'commit') entry.status = 'committed';
    if (r.kind === 'abort') entry.status = 'aborting';
    tt.set(t, entry);
    let note = `${had ? '' : `${t} added; `}${t}.lastLSN = ${r.lsn}`;
    if (r.kind === 'commit') note += ', status committed';
    if (r.kind === 'abort') note += ', status aborting';
    if (r.kind === 'update') {
      if (!dpt.has(r.page!)) {
        dpt.set(r.page!, r.lsn);
        note += `; ${r.page} dirty with recLSN ${r.lsn}`;
      } else note += `; ${r.page} already dirty (recLSN ${dpt.get(r.page!)})`;
    }
    return `${note}.`;
  };
  // Records up to the checkpoint build the tables that the checkpoint record stores.
  for (let i = 0; i <= cpIndex; i++) apply(log[i]!);
  const snap = () => ({
    txns: [...tt.values()].map((x) => ({ ...x })).sort((a, b) => a.txn.localeCompare(b.txn, 'en', { numeric: true })),
    dirty: [...dpt.entries()].map(([page, recLsn]) => ({ page, recLsn })).sort((a, b) => a.recLsn - b.recLsn),
  });
  const atCheckpoint = snap();
  const analysis: AnalysisRow[] = [];
  if (checkpoint !== null) analysis.push({ lsn: checkpoint, note: `Start at the checkpoint: ${atCheckpoint.txns.length} transaction${atCheckpoint.txns.length === 1 ? '' : 's'} and ${atCheckpoint.dirty.length} dirty page${atCheckpoint.dirty.length === 1 ? '' : 's'} read from it.` });
  for (let i = cpIndex + 1; i < log.length; i++) analysis.push({ lsn: log[i]!.lsn, note: apply(log[i]!) });
  // Committed transactions get their end record and leave the table.
  const committed = [...tt.values()].filter((x) => x.status === 'committed').map((x) => x.txn);
  for (const t of committed) tt.delete(t);
  if (committed.length) analysis.push({ lsn: log[log.length - 1]!.lsn, note: `End of log: ${committed.join(', ')} committed, so end record${committed.length === 1 ? ' is' : 's are'} written and ${committed.length === 1 ? 'it leaves' : 'they leave'} the table.` });
  const after = snap();
  const losers = after.txns.map((x) => x.txn);

  // Redo.
  const pageLsn: Record<string, number> = {};
  for (const r of log) if (r.page) pageLsn[r.page] = disk[r.page] ?? 0;
  const before = { ...pageLsn };
  const redoLsn = after.dirty.length ? Math.min(...after.dirty.map((d) => d.recLsn)) : null;
  const redo: RedoRow[] = [];
  if (redoLsn !== null)
    for (const r of log) {
      if (r.kind !== 'update' || r.lsn < redoLsn) continue;
      const rec = dpt.get(r.page!);
      let reason: string;
      let redone = false;
      if (rec === undefined) reason = `${r.page} is not in the dirty page table.`;
      else if (r.lsn < rec) reason = `LSN ${r.lsn} < recLSN ${rec} of ${r.page}.`;
      else if (pageLsn[r.page!]! >= r.lsn) reason = `pageLSN of ${r.page} is ${pageLsn[r.page!]} ≥ ${r.lsn}: already on disk.`;
      else {
        redone = true;
        reason = `pageLSN of ${r.page} was ${pageLsn[r.page!]} < ${r.lsn}: apply it, pageLSN = ${r.lsn}.`;
        pageLsn[r.page!] = r.lsn;
      }
      redo.push({ lsn: r.lsn, txn: r.txn!, page: r.page!, redone, reason });
    }

  // Undo.
  const byLsn = new Map(log.map((r) => [r.lsn, r]));
  const undo: UndoRow[] = [];
  let next = Math.ceil((log[log.length - 1]!.lsn + 1) / 10) * 10;
  const toUndo = new Map<string, number>(after.txns.map((x) => [x.txn, x.lastLsn]));
  while (toUndo.size) {
    let pickT = '';
    let pickL = -1;
    for (const [t, l] of toUndo)
      if (l > pickL) {
        pickT = t;
        pickL = l;
      }
    const r = byLsn.get(pickL);
    const p = prev.get(pickL) ?? 0;
    if (r && r.kind === 'update') {
      undo.push({ lsn: next, kind: 'CLR', txn: pickT, undoes: pickL, page: r.page!, undoNext: p });
      pageLsn[r.page!] = next;
      next += 10;
    }
    if (p === 0) {
      undo.push({ lsn: next, kind: 'end', txn: pickT });
      next += 10;
      toUndo.delete(pickT);
    } else toUndo.set(pickT, p);
  }
  const pages = Object.keys(pageLsn)
    .sort((a, b) => a.localeCompare(b, 'en', { numeric: true }))
    .map((page) => ({ page, before: before[page]!, after: pageLsn[page]! }));

  const list = (xs: string[]) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}`);
  const redone = redo.filter((x) => x.redone).length;
  const clrs = undo.filter((x) => x.kind === 'CLR');
  const parts = [
    `Analysis from ${checkpoint === null ? 'the start of the log' : `checkpoint ${checkpoint}`}: ${losers.length ? `loser${losers.length === 1 ? '' : 's'} ${list(losers)}` : 'no losers'}, ${after.dirty.length} dirty page${after.dirty.length === 1 ? '' : 's'}.`,
    redoLsn === null ? 'Nothing to redo.' : `Redo from LSN ${redoLsn}: ${redone} update${redone === 1 ? '' : 's'} redone, ${redo.length - redone} skipped.`,
    losers.length ? `Undo writes ${clrs.length} CLR${clrs.length === 1 ? '' : 's'} and ends ${list(losers)}.` : 'Nothing to undo.',
  ];
  return { input, checkpoint, atCheckpoint, analysis, txns: after.txns, dirty: after.dirty, losers, redoLsn, redo, undo, pages, answer: parts.join(' ') };
}
