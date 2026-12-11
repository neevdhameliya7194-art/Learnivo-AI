import { describe, expect, it } from 'vitest';
import { parseRecovery, recoveryRecordText, showRecovery, solveRecovery, type RecoveryMode } from '../src/recovery';

const LOG = 'T0 start\nT0 A 1000 950\nT0 B 2000 2050\nT0 commit\nT1 start\nT1 C 700 600\ncheckpoint T1\nT1 B 2050 2100\nT1 commit\nT2 start\nT2 A 950 900\nT3 start\nT3 D 50 80\nT3 commit';
const run = (mode: RecoveryMode, text: string) => {
  const p = parseRecovery(mode, text);
  if (!p.values) throw new Error(p.error);
  return solveRecovery(p.values);
};

/** The correct database after a crash: start values, then only committed transactions' writes in log order. */
function oracle(text: string) {
  const r = parseRecovery('immediate', text).values!.records;
  const committed = new Set(r.filter((x) => x.kind === 'commit').map((x) => x.tx));
  const db = new Map<string, number>();
  for (const x of r) if (x.kind === 'update' && !db.has(x.item)) db.set(x.item, x.old);
  for (const x of r) if (x.kind === 'update' && committed.has(x.tx)) db.set(x.item, x.value);
  return db;
}

/** A random strict log: an item written by a transaction stays locked until it commits or aborts. */
function randomLog(seed: number): string {
  let s = seed;
  const rnd = () => ((s = (s * 1103515245 + 12345) % 2147483648) / 2147483648);
  const items = ['A', 'B', 'C', 'D'];
  const value = new Map(items.map((x, i) => [x, 100 * (i + 1)]));
  const lock = new Map<string, string>();
  const running: string[] = [];
  const lines: string[] = [];
  let next = 1;
  let cp = false;
  for (let step = 0; step < 18; step++) {
    const roll = rnd();
    if (running.length === 0 || (roll < 0.25 && next <= 5)) {
      const t = `T${next++}`;
      running.push(t);
      lines.push(`${t} start`);
    } else if (roll < 0.65) {
      const t = running[Math.floor(rnd() * running.length)]!;
      const free = items.filter((x) => !lock.has(x) || lock.get(x) === t);
      if (!free.length) continue;
      const it = free[Math.floor(rnd() * free.length)]!;
      lock.set(it, t);
      const old = value.get(it)!;
      const nv = old + 10 + Math.floor(rnd() * 50);
      value.set(it, nv);
      lines.push(`${t} ${it} ${old} ${nv}`);
    } else if (roll < 0.85) {
      const t = running.splice(Math.floor(rnd() * running.length), 1)[0]!;
      const abort = rnd() < 0.25;
      if (abort) {
        // Roll back in memory: restore the values this transaction overwrote.
        const mine = lines.filter((l) => l.startsWith(`${t} `) && l.split(' ').length === 4).reverse();
        for (const l of mine) value.set(l.split(' ')[1]!, Number(l.split(' ')[2]));
      }
      for (const [k, v] of [...lock]) if (v === t) lock.delete(k);
      lines.push(`${t} ${abort ? 'abort' : 'commit'}`);
    } else if (!cp) {
      cp = true;
      lines.push(`checkpoint ${running.join(' ')}`);
    }
  }
  return lines.join('\n');
}

describe('log-based recovery', () => {
  it('immediate update: undo the running transaction, redo the committed ones (textbook log)', () => {
    const r = run('immediate', LOG);
    expect(r.checkpoint).toBe(6);
    expect(r.redo).toEqual(['T1', 'T3']);
    expect(r.undo).toEqual(['T2']);
    expect(r.answer).toBe('Redo T1, T3; undo T2; nothing for T0 (finished before the checkpoint).');
    expect(r.ops.map((o) => o.text)).toEqual(['Undo <T2, A, 950, 900>: A = 950', 'Redo <T1, B, 2050, 2100>: B = 2100', 'Redo <T3, D, 50, 80>: D = 80']);
    expect(r.finals).toEqual([
      { item: 'A', value: 950, how: 'restored by undoing T2' },
      { item: 'B', value: 2100, how: 'redone from T1' },
      { item: 'C', value: 600, how: 'written by T1 before the checkpoint' },
      { item: 'D', value: 80, how: 'redone from T3' },
    ]);
    expect(r.txs.find((t) => t.tx === 'T0')!.reason).toBe('committed before the checkpoint, so its changes are already on disk');
  });
  it('deferred update: redo every update of a committed transaction, ignore the rest', () => {
    const r = run('deferred', LOG);
    expect(r.answer).toBe('Redo T1, T3; ignore T2; nothing for T0 (finished before the checkpoint).');
    expect(r.ops.map((o) => o.text)).toEqual(['Redo <T1, C, 700, 600>: C = 600', 'Redo <T1, B, 2050, 2100>: B = 2100', 'Redo <T3, D, 50, 80>: D = 80']);
    expect(r.ops.every((o) => o.kind === 'redo')).toBe(true);
  });
  it('without a checkpoint every transaction is considered; aborts are undone again', () => {
    const r = run('immediate', 'T1 start; T1 X 5 -3; T2 start; T2 Y 1 2; T1 abort; T2 commit');
    expect(r.checkpoint).toBe(-1);
    expect(r.answer).toBe('Redo T2; undo T1.');
    expect(r.finals.map((f) => [f.item, f.value])).toEqual([['X', 5], ['Y', 2]]);
    expect(r.txs[0]!.reason).toBe('aborted; undoing it again restores the old values safely');
    expect(r.ops[0]!.text).toBe('Undo <T1, X, 5, −3>: X = 5');
  });
  it('matches the committed-only database on random strict logs (independent check)', () => {
    let checked = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const text = randomLog(seed);
      if (!parseRecovery('immediate', text).values) throw new Error(`${seed}: ${parseRecovery('immediate', text).error}\n${text}`);
      const want = oracle(text);
      for (const mode of ['immediate', 'deferred'] as const) {
        const got = new Map(run(mode, text).finals.map((f) => [f.item, f.value]));
        expect(got, `seed ${seed} ${mode}\n${text}`).toEqual(want);
      }
      checked++;
    }
    expect(checked).toBe(300);
  });
  it('formats records', () => {
    expect(showRecovery(-4)).toBe('−4');
    expect(recoveryRecordText({ kind: 'checkpoint', active: ['T1', 'T2'] })).toBe('<checkpoint {T1, T2}>');
    expect(recoveryRecordText({ kind: 'start', tx: 'T1' })).toBe('<T1 start>');
    // Angle brackets, braces and commas are accepted, as in textbooks.
    const r = run('immediate', '<T1 start>\n<T1, A, 10, 20>\n<checkpoint {T1}>\n<T1 commit>');
    expect(r.answer).toBe('Redo T1; undo none.');
    expect(run('immediate', 'start T5\nt5 a 1 2').txs[0]!.tx).toBe('T5');
  });
  it('every error message', () => {
    const err = (t: string) => parseRecovery('immediate', t).error;
    expect(err('  ')).toBe('Type the log, one record per line, like "T1 start" or "T1 A 100 50".');
    expect(err(Array.from({ length: 41 }, () => 'T1 start').join('\n'))).toBe('The log has 41 records; use at most 40.');
    expect(err('checkpoint X1')).toBe('Line 1 ("checkpoint X1"): "X1" is not a transaction name like T1.');
    expect(err('T1 start\ncheckpoint')).toBe('Line 2 ("checkpoint"): the checkpoint must list the transactions running at that point (T1).');
    expect(err('checkpoint T1')).toBe('Line 1 ("checkpoint T1"): the checkpoint must list the transactions running at that point (none).');
    expect(err('hello')).toBe('Line 1 ("hello"): start with a transaction name like T1, or the word checkpoint.');
    expect(err('T1 start\nT1 start')).toBe('Line 2 ("T1 start"): T1 has already started.');
    expect(err(Array.from({ length: 10 }, (_, i) => `T${i + 1} start`).join('\n'))).toBe('Use at most 9 transactions.');
    expect(err('T1 commit')).toBe('Line 1 ("T1 commit"): T1 has no start record before this.');
    expect(err('T1 start\nT1 commit\nT1 A 1 2')).toBe('Line 3 ("T1 A 1 2"): T1 has already committed or aborted.');
    expect(err('T1 start\nT1 9A 1 2')).toBe('Line 2 ("T1 9A 1 2"): "9A" is not a data item name like A or balance.');
    expect(err('T1 start\nT1 A x 2')).toBe('Line 2 ("T1 A x 2"): the old and new values must be numbers.');
    expect(err('T1 start\nT1 read A')).toBe('Line 2 ("T1 read A"): write "T1 start", "T1 A 100 50" (item, old value, new value), "T1 commit", "T1 abort" or "checkpoint T1 T2".');
    expect(err(LOG)).toBeUndefined();
  });
});
