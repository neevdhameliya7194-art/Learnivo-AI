import { describe, expect, it } from 'vitest';
import { parseAries, solveAries } from '../src/aries';

const LOG = '10 T1 update P1\n20 T2 update P2\n30 T1 update P3\n40 T1 commit\n50 checkpoint\n60 T2 update P1\n70 T3 update P2\n80 T2 update P4';
const run = (...a: Parameters<typeof parseAries>) => {
  const p = parseAries(...a);
  if (!p.values) throw new Error(p.error);
  return solveAries(p.values);
};

describe('ARIES recovery', () => {
  it('analysis, redo and undo on a log with a checkpoint', () => {
    const r = run(LOG, 'P1 10, P2 0');
    expect(r.atCheckpoint.txns).toEqual([
      { txn: 'T1', lastLsn: 40, status: 'committed' },
      { txn: 'T2', lastLsn: 20, status: 'running' },
    ]);
    expect(r.atCheckpoint.dirty).toEqual([
      { page: 'P1', recLsn: 10 },
      { page: 'P2', recLsn: 20 },
      { page: 'P3', recLsn: 30 },
    ]);
    expect(r.analysis.map((x) => x.note)).toEqual([
      'Start at the checkpoint: 2 transactions and 3 dirty pages read from it.',
      'T2.lastLSN = 60; P1 already dirty (recLSN 10).',
      'T3 added; T3.lastLSN = 70; P2 already dirty (recLSN 20).',
      'T2.lastLSN = 80; P4 dirty with recLSN 80.',
      'End of log: T1 committed, so end record is written and it leaves the table.',
    ]);
    expect(r.losers).toEqual(['T2', 'T3']);
    expect(r.redoLsn).toBe(10);
    expect(r.redo.map((x) => [x.lsn, x.redone])).toEqual([
      [10, false],
      [20, true],
      [30, true],
      [60, true],
      [70, true],
      [80, true],
    ]);
    expect(r.redo[0]!.reason).toBe('pageLSN of P1 is 10 ≥ 10: already on disk.');
    expect(r.undo).toEqual([
      { lsn: 90, kind: 'CLR', txn: 'T2', undoes: 80, page: 'P4', undoNext: 60 },
      { lsn: 100, kind: 'CLR', txn: 'T3', undoes: 70, page: 'P2', undoNext: 0 },
      { lsn: 110, kind: 'end', txn: 'T3' },
      { lsn: 120, kind: 'CLR', txn: 'T2', undoes: 60, page: 'P1', undoNext: 20 },
      { lsn: 130, kind: 'CLR', txn: 'T2', undoes: 20, page: 'P2', undoNext: 0 },
      { lsn: 140, kind: 'end', txn: 'T2' },
    ]);
    expect(r.answer).toBe('Analysis from checkpoint 50: losers T2 and T3, 4 dirty pages. Redo from LSN 10: 5 updates redone, 1 skipped. Undo writes 4 CLRs and ends T2 and T3.');
  });

  it('skips by recLSN and by page not dirty, and handles abort and end', () => {
    const r = run('10 T1 update P1\n20 T1 commit\n30 T1 end\n40 T2 update P2\n50 T2 abort', 'P1 10');
    expect(r.losers).toEqual(['T2']);
    expect(r.txns[0]!.status).toBe('aborting');
    expect(r.redoLsn).toBe(10);
    expect(r.answer).toBe('Analysis from the start of the log: loser T2, 2 dirty pages. Redo from LSN 10: 1 update redone, 1 skipped. Undo writes 1 CLR and ends T2.');
    const done = run('10 T1 update P1\n20 T1 commit', '');
    expect(done.answer).toBe('Analysis from the start of the log: no losers, 1 dirty page. Redo from LSN 10: 1 update redone, 0 skipped. Nothing to undo.');
  });

  it('random logs: every loser update gets exactly one CLR in descending order, and redo brings every page up to its last update', () => {
    let seed = 9;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 150; t++) {
      const lines: string[] = [];
      const done = new Set<string>();
      let lsn = 0;
      for (let i = 0; i < 14; i++) {
        lsn += 10;
        const tx = `T${1 + Math.floor(rnd() * 4)}`;
        const x = rnd();
        if (done.has(tx)) continue;
        if (x < 0.08 && i > 3) lines.push(`${lsn} checkpoint`);
        else if (x < 0.18) {
          lines.push(`${lsn} ${tx} commit`);
          done.add(tx);
        } else lines.push(`${lsn} ${tx} update P${1 + Math.floor(rnd() * 4)}`);
      }
      if (!lines.length) continue;
      const r = run(lines.join('\n'), '');
      const updates = r.input.log.filter((x) => x.kind === 'update');
      const loserUpdates = updates.filter((u) => r.losers.includes(u.txn!)).map((u) => u.lsn);
      const clrs = r.undo.filter((x) => x.kind === 'CLR').map((x) => x.undoes!);
      expect([...clrs].sort((a, b) => a - b)).toEqual(loserUpdates);
      expect(clrs).toEqual([...clrs].sort((a, b) => b - a));
      for (const p of new Set(updates.map((u) => u.page!))) {
        const lastLsn = Math.max(...updates.filter((u) => u.page === p).map((u) => u.lsn));
        const redoneMax = Math.max(0, ...r.redo.filter((x) => x.page === p && x.redone).map((x) => x.lsn));
        expect(redoneMax).toBe(lastLsn);
      }
      expect(r.undo.filter((x) => x.kind === 'end').map((x) => x.txn).sort()).toEqual([...r.losers].sort());
    }
  });

  it('clear mistakes', () => {
    expect(parseAries('', '').error).toBe('Type the log, one record per line, such as 10 T1 update P1.');
    expect(parseAries('x T1 update P1', '').error).toBe('Line 1: start with the LSN, a whole number such as 10.');
    expect(parseAries('20 T1 update P1\n10 T1 commit', '').error).toBe('Line 2: LSN 10 must be larger than the LSN before it.');
    expect(parseAries('10 X1 update P1', '').error).toBe('Line 1: name the transaction T1, T2… after the LSN, or write "10 checkpoint".');
    expect(parseAries('10 T1 write P1', '').error).toBe('Line 1: the record must be update, commit, abort or end.');
    expect(parseAries('10 T1 update', '').error).toBe('Line 1: an update names one page, such as 10 T1 update P1.');
    expect(parseAries('10 T1 commit P1', '').error).toBe('Line 1: commit takes no page.');
    expect(parseAries('10 checkpoint now', '').error).toBe('Line 1: write a checkpoint as just "10 checkpoint".');
    expect(parseAries('10 T1 update P1', 'P1').error).toBe('"P1" should be a page and its pageLSN on disk, such as P1 20.');
    expect(parseAries('10 T1 update P1', 'P9 5').error).toBe('Page P9 is not updated anywhere in the log.');
    expect(parseAries('10 T1 update P1', 'P1 5, P1 6').error).toBe('Page P1 is listed twice.');
    expect(parseAries('10 T1 commit\n20 T1 update P1', '').error).toBe('T1 has an update at LSN 20 after it committed.');
    expect(parseAries('10 T1 end\n20 T1 update P1', '').error).toBe('T1 has a record at LSN 20 after its end record.');
    expect(parseAries('10 T1 abort\n20 T1 commit', '').error).toBe('T1 cannot commit after it aborted.');
  });
});
