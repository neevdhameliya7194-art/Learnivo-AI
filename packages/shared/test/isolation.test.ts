import { describe, expect, it } from 'vitest';
import { parseIsolation, solveIsolation } from '../src/isolation';

const run = (init: string, s: string) => {
  const p = parseIsolation(init, s);
  if (!p.values) throw new Error(p.error);
  return solveIsolation(p.values);
};
const seen = (init: string, s: string) => run(init, s).rows.filter((r) => r.seen[0] !== '').map((r) => r.seen.join(' '));

describe('SQL isolation levels', () => {
  it('dirty read: only read uncommitted sees a write that is rolled back', () => {
    const r = run('A=100', 'w1(A,50) r2(A) a1 c2');
    expect(r.rows[1]!.seen).toEqual(['50', '100', '100', '100']);
    expect(r.problems.map((p) => p.map(Boolean))).toEqual([[true, false, false], [false, false, false], [false, false, false], [false, false, false]]);
    expect(r.lines[0]).toBe('Read uncommitted: dirty read (r2(A) sees A = 50 from T1, which has not committed and later aborts).');
    expect(r.answer).toBe('The weakest level that keeps this schedule free of read anomalies is read committed.');
  });

  it('non-repeatable read: needs repeatable read', () => {
    const r = run('A=100', 'r1(A) w2(A,50) c2 r1(A) c1');
    expect(r.rows[3]!.seen).toEqual(['50', '50', '100', '100']);
    expect(r.lines[1]).toBe('Read committed: non-repeatable read (T1 reads A as 100, then as 50).');
    expect(r.weakest).toBe(2);
  });

  it('phantom: a count grows at every level but serializable', () => {
    const r = run('A=1,B=2', 'n1 w2(C,3) c2 n1 c1');
    expect(r.rows[3]!.seen).toEqual(['3', '3', '3', '2']);
    expect(r.lines[2]).toBe('Repeatable read: phantom (T1 counts 2 rows, then 3).');
    expect(r.weakest).toBe(3);
  });

  it('a transaction sees its own writes, and those are not anomalies', () => {
    expect(seen('A=1', 'r1(A) n1 w1(A,5) w1(B,6) r1(A) r1(B) n1 c1')).toEqual(['1 1 1 1', '1 1 1 1', '5 5 5 5', '6 6 6 6', '2 2 2 2']);
    expect(run('A=1', 'r1(A) n1 w1(A,5) w1(B,6) r1(A) n1 c1').weakest).toBe(0);
  });

  it('serializable reads from its first operation; repeatable read from the first read of that row', () => {
    expect(seen('A=1 B=2', 'r1(A) w2(B,9) c2 r1(B) c1')).toEqual(['1 1 1 1', '9 9 9 2']);
    expect(seen('A=1', 'r1(Z) w2(Z,7) c2 r1(Z)')).toEqual(['none none none none', '7 7 none none']);
  });

  it('on random schedules stronger levels never add anomalies, and the standard’s guarantees hold', () => {
    let seed = 41;
    const rnd = (n: number) => {
      seed = (seed * 48271) % 2147483647;
      return seed % n;
    };
    let ran = 0;
    for (let t = 0; t < 3000 && ran < 400; t++) {
      const s = Array.from({ length: 12 }, () => {
        const tx = 1 + rnd(3);
        const it = 'ABCD'[rnd(4)];
        return [`r${tx}(${it})`, `r${tx}(${it})`, `w${tx}(${it},${rnd(90)})`, `n${tx}`, `c${tx}`][rnd(5)]!;
      }).join(' ');
      const p = parseIsolation('A=100 B=200', s);
      if (!p.values) continue;
      ran++;
      const r = solveIsolation(p.values);
      const bad = r.problems.map((x) => x.map(Boolean));
      expect(bad[3]).toEqual([false, false, false]);
      expect(bad[2]!.slice(0, 2)).toEqual([false, false]);
      expect(bad[1]![0]).toBe(false);
      // With no abort, a serializable read equals what the committed history held when the transaction began.
      p.values.ops.forEach((op, i) => {
        if (op.kind !== 'read' || p.values!.ops.slice(0, i).some((o) => o.tx === op.tx && o.kind === 'write' && o.item === op.item)) return;
        const start = p.values!.ops.findIndex((o) => o.tx === op.tx);
        let value: string = { A: '100', B: '200' }[op.item!] ?? 'none';
        p.values!.ops.slice(0, start).forEach((c, ci) => {
          if (c.kind !== 'commit') return;
          const w = p.values!.ops.slice(0, ci).filter((o) => o.tx === c.tx && o.kind === 'write' && o.item === op.item).at(-1);
          if (w) value = String(w.value);
        });
        expect(r.rows[i]!.seen[3]).toBe(value);
      });
    }
    expect(ran).toBeGreaterThan(100);
  });

  it('clear mistakes', () => {
    const e = (i: string, s: string) => parseIsolation(i, s).error;
    expect(e('', 'r1(A)')).toBe('Give at least one starting row, such as A=100.');
    expect(e('A:3', 'r1(A)')).toBe('"A:3" is not a starting value. Write rows like A=100, B=50 with no spaces around =.');
    expect(e('A=1 a=2', 'r1(A)')).toBe('A is given twice in the starting values.');
    expect(e('A=1', '')).toBe('Type a schedule, such as r1(A) w2(A,50) c2 r1(A) c1.');
    expect(e('A=1', 'w1(A)')).toBe('"w1(A)" is not an operation. Use r1(A), w1(A,50), n1 (count the rows), c1 (commit) or a1 (abort).');
    expect(e('A=1', 'r7(A)')).toBe('Use transactions 1 to 4.');
    expect(e('A=1', 'c1 r1(A)')).toBe('T1 has already committed, so it cannot run r1(A).');
    expect(e('A=1', 'w1(A,2) w2(A,3)')).toBe('T2 writes A while T1 still holds an uncommitted write of it. Every level makes T2 wait, so end T1 first.');
    expect(e('A=1', 'w1(A,2) c1')).toBe('Nothing is read. Add a read such as r1(A) or a count such as n1.');
    expect(e('A=1', Array(25).fill('r1(A)').join(' '))).toBe('Use at most 24 operations.');
  });
});
