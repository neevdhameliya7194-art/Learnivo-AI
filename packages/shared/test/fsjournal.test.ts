import { describe, expect, it } from 'vitest';
import { JOURNAL_MEANING, journalOutcome, journalWrites, parseJournal, solveJournal, type JournalMode } from '../src/fsjournal';

const base = { mode: 'ordered' as JournalMode, blocks: '1', order: 'D I B', crash: '3' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseJournal({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveJournal(p.values);
};
const error = (f: Partial<typeof base>) => parseJournal({ ...base, ...f }).error;
const ORDERS = ['DIB', 'DBI', 'IDB', 'IBD', 'BDI', 'BID'];

describe('Journaling file system', () => {
  it('without a journal: the textbook cases of one and of two finished writes', () => {
    const one = (order: string) => run({ mode: 'none', order, crash: '1' }).outcome;
    expect([one('DIB'), one('IDB'), one('BID')]).toEqual(['lost data', 'clash and garbage', 'leak']);
    const two = (order: string) => run({ mode: 'none', order, crash: '2' }).outcome;
    expect([two('IBD'), two('IDB'), two('BDI')]).toEqual(['garbage', 'clash', 'leak']);
    for (const order of ORDERS) {
      expect(run({ mode: 'none', order, crash: '0' }).outcome).toBe('old');
      expect(run({ mode: 'none', order, crash: '3' }).outcome).toBe('new');
      // The order of the finished writes does not matter, only which ones they are.
      expect(two(order)).toBe(two(`${order[1]}${order[0]}${order[2]}`));
      // No order is safe at every moment.
      expect(run({ mode: 'none', order, crash: '0' }).all.some((o) => !JOURNAL_MEANING[o].sound)).toBe(true);
    }
  });

  it('ordered and data journaling are safe at every moment; writeback can end in garbage', () => {
    for (const mode of ['ordered', 'data'] as const) {
      const r = run({ mode, crash: '0' });
      expect(r.all.every((o) => JOURNAL_MEANING[o].sound)).toBe(true);
      expect(r.lines[3]).toBe('No crash, at any moment, leaves a broken file or file system.');
      expect(r.all.at(-1)).toBe('new');
      // Once new, never old again.
      const first = r.all.indexOf('new');
      expect(r.all.slice(first).every((o) => o === 'new')).toBe(true);
      expect(r.writes[first - 1]!.what).toBe('TxE');
    }
    const w = run({ mode: 'writeback', crash: '4' });
    expect(w.outcome).toBe('garbage');
    expect(w.lines[3]).toBe('A crash after write 4, 5, 6 or 7 leaves a broken file or file system.');
  });

  it('agrees with a disk of real blocks that is crashed and replayed', () => {
    for (const mode of ['none', 'writeback', 'ordered', 'data'] as const)
      for (const order of mode === 'none' ? ORDERS : ['DIB']) {
        const writes = journalWrites(mode, 2, order);
        for (let crash = 0; crash <= writes.length; crash++) {
          // The disk before: block 7 is free and holds junk, the file has no block 7.
          const disk: Record<string, string> = { D: 'junk', I: 'without 7', B: '7 free' };
          const fresh: Record<string, string> = { D: 'new', I: 'with 7', B: '7 used' };
          let log: string[] = [];
          for (const w of writes.slice(0, crash)) {
            if (w.place === 'home') disk[w.what] = fresh[w.what]!;
            else if (w.what === 'free') log = [];
            else log.push(w.what);
          }
          if (log.includes('TxE')) for (const x of log) if (fresh[x]) disk[x] = fresh[x]!;
          const r = run({ mode, blocks: '2', order, crash: String(crash) });
          const points = disk.I === 'with 7';
          const used = disk.B === '7 used';
          const good = disk.D === 'new';
          const sound = points === used && (!points || good);
          expect(JOURNAL_MEANING[r.outcome].sound).toBe(sound);
          expect(r.after).toEqual({ data: good, inode: points, bitmap: used });
          expect(journalOutcome(r.after)).toBe(r.outcome);
          expect(r.frames).toHaveLength(crash + 2);
        }
      }
  });

  it('counts the blocks written', () => {
    expect(run({ mode: 'none', blocks: '10', crash: '0' }).total).toBe(12);
    // Metadata journaling: start, inode, bitmap, commit, then both in place, and the journal freed.
    expect(run({ mode: 'ordered', blocks: '10' }).total).toBe(10 + 7);
    expect(run({ mode: 'data', blocks: '10' }).total).toBe(2 * 10 + 7);
    expect(run({ mode: 'data', blocks: '100' }).lines[4]).toBe('207 blocks written to add 100 data blocks: 2.07 for each.');
  });

  it('the text of recovery', () => {
    expect(run({ crash: '1' }).lines[1]).toBe('The journal is empty, so recovery has nothing to do.');
    expect(run({ crash: '3' }).lines[1]).toBe('The transaction in the journal has no commit block. Recovery throws it away.');
    expect(run({ crash: '5' }).lines[1]).toBe('The journal holds a committed transaction. Recovery copies the inode and the bitmap from the journal to their places; the data was never in the journal.');
    expect(run({ crash: '8' }).lines[1]).toBe('Every write is done before the power fails, so there is nothing to repair.');
    expect(run({ mode: 'writeback', crash: '7' }).lines[1]).toBe('The journal is already empty, so recovery has nothing to do.');
    expect(run({ mode: 'none', crash: '1' }).lines[1]).toContain('the whole disk has to be checked');
  });

  it('mistakes', () => {
    expect(error({ blocks: '0' })).toBe('Add 1 to 1000 data blocks (a whole number).');
    expect(error({ mode: 'none', order: 'D I I' })).toBe('The order must name D, I and B once each, such as D I B.');
    expect(error({ crash: '9' })).toBe('The crash comes after 0 to 8 writes (a whole number).');
    expect(error({ mode: 'none', crash: '4' })).toBe('The crash comes after 0 to 3 writes (a whole number).');
    expect(error({ crash: '1.5' })).toBe('The crash comes after 0 to 8 writes (a whole number).');
  });
});
