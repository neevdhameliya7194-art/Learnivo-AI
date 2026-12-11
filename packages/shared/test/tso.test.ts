import { describe, expect, it } from 'vitest';
import { parseTso, solveTso, type TsoMode } from '../src/tso';

const run = (schedule: string, order = '', mode: TsoMode = 'basic') => {
  const p = parseTso(schedule, order, mode);
  if (!p.values) throw new Error(p.error);
  return solveTso(p.values);
};

describe('Timestamp ordering', () => {
  it('rolls back an old transaction that writes after a younger one read', () => {
    const r = run('R1(A) R2(A) W1(A) W2(A) C2');
    expect(r.rows.map((x) => x.outcome)).toEqual(['run', 'run', 'rejected', 'run', 'commit']);
    expect(r.rows[1]!.note).toBe('R2(A): TS(T2) = 2 ≥ W-TS(A) = 0, so the read runs; R-TS(A) becomes 2 (max(1, 2)).');
    expect(r.rows[2]!.note).toBe('W1(A): TS(T1) = 1 < R-TS(A) = 2. A younger transaction has already read A, so T1 is rolled back.');
    expect(r.rows[3]!.note).toBe('W2(A): TS(T2) = 2 ≥ R-TS(A) = 2 and ≥ W-TS(A) = 0, so the write runs; W-TS(A) becomes 2.');
    expect(r.rows[4]!.note).toBe('C2: T2 commits. Timestamps do not change.');
    expect(r.answer).toBe('T1 is rolled back at step 3 (W1(A)). 3 of 4 reads and writes run; T2 finishes.');
  });

  it('a late read is rejected and later operations of the rolled-back transaction are skipped', () => {
    const r = run('W2(A) R1(A) W1(B) C1 R2(B)');
    expect(r.rows[1]!.note).toBe('R1(A): TS(T1) = 1 < W-TS(A) = 2. T1 would read a value written by a younger transaction, so T1 is rolled back.');
    expect(r.rows[2]!.note).toBe('W1(B): T1 was rolled back at step 2, so this operation does not run.');
    expect(r.rows[3]!.note).toBe('C1: T1 was rolled back at step 2, so it cannot commit.');
    expect(r.rows.map((x) => x.outcome)).toEqual(['run', 'rejected', 'skipped', 'no-commit', 'run']);
    expect(r.rows[4]!.rts).toEqual({ A: 0, B: 2 });
  });

  it('the Thomas write rule ignores an obsolete write instead of rolling back', () => {
    const s = 'R1(A) W2(A) C2 W1(A) C1';
    const basic = run(s);
    expect(basic.rows[3]!.note).toBe('W1(A): TS(T1) = 1 < W-TS(A) = 2. A younger transaction has already written A, so T1 is rolled back.');
    expect(basic.answer).toBe('T1 is rolled back at step 4 (W1(A)). 2 of 3 reads and writes run; T2 finishes.');
    const thomas = run(s, '', 'thomas');
    expect(thomas.rows[3]!.outcome).toBe('ignored');
    expect(thomas.rows[3]!.note).toBe('W1(A): TS(T1) = 1 ≥ R-TS(A) = 1 but < W-TS(A) = 2. The write is obsolete, so the Thomas write rule ignores it and T1 carries on.');
    expect(thomas.answer).toBe('Every operation is allowed or safely ignored: the schedule is view equivalent to the serial order T1 → T2. 1 obsolete write was ignored.');
    expect(run('R1(A) W1(A) R2(A) W2(A)').answer).toBe('Every operation is allowed: the schedule is conflict equivalent to the serial order T1 → T2.');
  });

  it('a chosen timestamp order changes who is older', () => {
    const r = run('R1(A) R2(A) W1(A)', 'T2 T1');
    expect(r.ts).toEqual({ 2: 1, 1: 2 });
    expect(r.rolledBack).toEqual([]);
    expect(r.rows[0]!.note).toBe('R1(A): TS(T1) = 2 ≥ W-TS(A) = 0, so the read runs; R-TS(A) becomes 2 (max(0, 2)).');
    expect(r.rows[1]!.note).toBe('R2(A): TS(T2) = 1 ≥ W-TS(A) = 0, so the read runs; R-TS(A) stays 2 (max(2, 1)).');
  });

  it('runs a schedule without rollback exactly when every conflicting pair is in timestamp order (random schedules)', () => {
    let seed = 3;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    let clean = 0;
    for (let t = 0; t < 600; t++) {
      const n = 2 + Math.floor(rnd() * 3);
      const ops = Array.from({ length: 4 + Math.floor(rnd() * 6) }, () => `${rnd() < 0.5 ? 'R' : 'W'}${1 + Math.floor(rnd() * n)}(${'ABC'[Math.floor(rnd() * 2)]})`);
      const p = parseTso(ops.join(' '), '', 'basic').values!;
      const r = solveTso(p);
      let inOrder = true;
      for (let i = 0; i < p.ops.length; i++)
        for (let j = i + 1; j < p.ops.length; j++) {
          const a = p.ops[i]!;
          const b = p.ops[j]!;
          if (a.t !== b.t && a.item === b.item && (a.kind === 'W' || b.kind === 'W') && r.ts[a.t]! > r.ts[b.t]!) inOrder = false;
        }
      expect(r.rolledBack.length === 0).toBe(inOrder);
      if (inOrder) clean++;
      // The Thomas rule never rolls back more transactions than the basic protocol on the same schedule when the basic run has none.
      const th = solveTso({ ...p, mode: 'thomas' });
      if (r.rolledBack.length === 0) expect(th.rolledBack).toEqual([]);
      // Timestamps only grow, and only to the timestamp of a transaction that ran.
      for (let k = 1; k < r.rows.length; k++)
        for (const x of r.items) {
          expect(r.rows[k]!.rts[x]!).toBeGreaterThanOrEqual(r.rows[k - 1]!.rts[x]!);
          expect(r.rows[k]!.wts[x]!).toBeGreaterThanOrEqual(r.rows[k - 1]!.wts[x]!);
        }
    }
    expect(clean).toBeGreaterThan(30);
  });

  it('explains mistakes', () => {
    expect(parseTso('', '', 'basic').error).toBe('Type a schedule such as R1(A) W2(A) R2(B) W1(B).');
    expect(parseTso('R1(A) X2(A)', '', 'basic').error).toBe('"X2(A)" is not an operation. Write reads as R1(A), writes as W1(A) and commits as C1.');
    expect(parseTso('R1(A) C1 W1(A)', '', 'basic').error).toBe('T1 has already committed, so it cannot run W1(A).');
    expect(parseTso(Array(31).fill('R1(A)').join(' '), '', 'basic').error).toBe('Use at most 30 operations.');
    expect(parseTso('R1(A) R2(A) R3(A) R4(A) R5(A) R6(A) R7(A)', '', 'basic').error).toBe('Use at most 6 transactions.');
    expect(parseTso('R1(A) R2(A)', 'T2 X', 'basic').error).toBe('"X" is not a transaction: write the order as T1 T2 T3.');
    expect(parseTso('R1(A) R2(A)', 'T2 T3', 'basic').error).toBe('T3 is in the timestamp order but not in the schedule.');
    expect(parseTso('R1(A) R2(A)', 'T2 T2', 'basic').error).toBe('T2 appears twice in the timestamp order.');
    expect(parseTso('R1(A) R2(A)', 'T2', 'basic').error).toBe('The timestamp order must list every transaction once: T1 is missing.');
    expect(parseTso('r1(x) w2( y ) c2', 'T2 → T1', 'basic').values?.ops.map((o) => o.text)).toEqual(['R1(X)', 'W2(Y)', 'C2']);
  });
});
