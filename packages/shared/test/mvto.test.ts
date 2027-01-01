import { describe, expect, it } from 'vitest';
import { mvtoOpText, parseMvto, solveMvto } from '../src/mvto';

const run = (schedule: string) => {
  const p = parseMvto({ schedule });
  if (!p.values) throw new Error(p.error);
  return solveMvto(p.values);
};
const error = (schedule: string) => parseMvto({ schedule }).error;

describe('Multiversion timestamp ordering', () => {
  it('a read that comes late gets the old version', () => {
    // A well-known textbook run, with the timestamps 150, 175, 200 and 225 written as 1, 2, 3 and 4.
    const r = run('R1(A) W1(A) R3(A) W3(A) R2(A) R4(A)');
    expect(r.reads.map((q) => [q.t, q.w])).toEqual([[1, 0], [3, 1], [2, 1], [4, 3]]);
    expect(r.answer).toBe('Nobody is rolled back. T1, T2, T3 and T4 can commit.');
    expect(r.lines.at(-1)).toBe('Ordinary timestamp ordering, with one version of each item, would refuse R2(A) and roll back T2.');
    expect(r.lines[2]).toBe('Versions of A at the end: written at 0, last read at 1; written at 1, last read at 3; written at 3, last read at 4.');
  });

  it('a write that comes too late is refused', () => {
    const r = run('R1(A) R3(A) W2(A) R2(B) W3(B)');
    expect(r.rolledBack).toEqual([2]);
    expect(r.frames[3]!.note).toBe('W2(A): too late. T3 has already read the first version of A and should have seen this one. T2 is rolled back.');
    expect(r.frames[4]!.note).toBe('R2(B): skipped, because T2 was rolled back.');
    expect(r.answer).toBe('T2 is rolled back. T1 and T3 can commit.');
  });

  it('a rollback takes the readers along', () => {
    const r = run('W1(A) R2(A) W2(B) R3(B) R3(C) W1(C) R4(A)');
    expect(r.rolledBack).toEqual([1, 2, 3]);
    expect(r.frames[6]!.note).toContain('T2 and T3 read what a rolled-back transaction wrote, so they fall too.');
    expect(r.reads.at(-1)).toEqual({ at: 6, t: 4, item: 'A', w: 0 });
    expect(run('W1(A) R2(A) W1(A)').answer).toBe('T1 and T2 are rolled back. Nobody can commit.');
    expect(run('W1(A) R1(A) W1(A)').frames[3]!.event).toBe('overwrite');
  });

  it('3,000 random schedules: survivors read exactly what a run one after the other would give', () => {
    let s = 9;
    const rand = (n: number) => {
      s = (s * 1103515245 + 12345) % 2147483648;
      return Math.floor((s / 2147483648) * n);
    };
    let clean = 0;
    for (let k = 0; k < 3000; k++) {
      const text = Array.from({ length: 3 + rand(14) }, () => `${rand(5) < 3 ? 'R' : 'W'}${1 + rand(4)}(${'ABC'[rand(3)]})`).join(' ');
      const r = run(text);
      const { ops } = r.input;
      expect(ops.map(mvtoOpText).join(' ')).toBe(text);
      // Run the survivors one after the other, in the order of their numbers, on a single copy.
      const value: Record<string, number> = {};
      const serial = new Map<number, number>();
      for (const t of r.transactions.filter((x) => !r.rolledBack.includes(x)))
        ops.forEach((o, i) => {
          if (o.t !== t) return;
          if (o.kind === 'R') serial.set(i, value[o.item] ?? 0);
          else value[o.item] = t;
        });
      for (const q of r.reads) if (!r.rolledBack.includes(q.t)) expect(q.w, `${text} read ${q.at}`).toBe(serial.get(q.at));
      // The newest version of each item is what the serial run leaves behind.
      const last = r.frames.at(-1)!.versions;
      for (const x of r.items) expect(last[x]!.at(-1)!.w).toBe(value[x] ?? 0);
      // Whatever ordinary timestamp ordering accepts is accepted here too.
      const [R, W]: [Record<string, number>, Record<string, number>] = [{}, {}];
      const refused = ops.findIndex((o) => {
        if (o.t < (W[o.item] ?? 0) || (o.kind === 'W' && o.t < (R[o.item] ?? 0))) return true;
        if (o.kind === 'R') R[o.item] = Math.max(o.t, R[o.item] ?? 0);
        else W[o.item] = o.t;
        return false;
      });
      expect(r.plain).toBe(refused < 0 ? undefined : refused);
      if (refused < 0) {
        clean++;
        expect(r.rolledBack).toEqual([]);
      }
    }
    expect(clean).toBeGreaterThan(100);
  });

  it('reading the input, and mistakes', () => {
    expect(run('r1(a), w2(b); R 2 ( A )').input.ops).toHaveLength(3);
    expect(error('R1(A) X2(A)')).toBe('“X2(A)” is not an operation. Write R1(A) for a read by T1 and W2(B) for a write by T2.');
    expect(error('')).toBe('Give 1 to 20 operations, such as R1(A) W2(A) R1(A).');
    expect(error('R0(A)')).toBe('Transactions are numbered from 1 to 9.');
    expect(error('R1(A) R2(A) R3(A) R4(A) R5(A) R6(A) R7(A)')).toBe('Use at most 6 transactions.');
    expect(error('R1(A) R1(B) R1(C) R1(D) R1(E)')).toBe('Use at most 4 data items.');
  });
});
