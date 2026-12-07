import { describe, expect, it } from 'vitest';
import { analyseRecovery, analyseSerializability, parseSchedule, scheduleTable, showOrder, type Schedule } from '../src/txn';

const S = (text: string): Schedule => {
  const r = parseSchedule(text);
  if (!r.schedule) throw new Error(r.error);
  return r.schedule;
};

describe('parseSchedule', () => {
  it('reads operations in several notations', () => {
    const s = S('r1(a), W2 ( b ); T3:R(c) c1 commit2 A3');
    expect(s.ops.map((o) => o.text)).toEqual(['R1(A)', 'W2(B)', 'R3(C)', 'Commit T1', 'Commit T2', 'Abort T3']);
    expect(s).toMatchObject({ txns: [1, 2, 3], items: ['A', 'B', 'C'] });
    expect(scheduleTable(S('R1(A) W2(A) C1'))).toEqual({ header: ['#', 'T1', 'T2'], rows: [['1', 'R(A)', '·'], ['2', '·', 'W(A)'], ['3', 'commit', '·']] });
  });
  it('explains what is wrong', () => {
    expect(parseSchedule(' ').error).toMatch(/Type a schedule/);
    expect(parseSchedule('R1(A) X2(B)').error).toBe('"X2(B)" is not an operation. Write a read as R1(A), a write as W2(B), a commit as C1 and an abort as A1.');
    expect(parseSchedule('R1(A) C1 W1(A)').error).toBe('T1 has already committed (step 2), so W1(A) cannot come after it.');
    expect(parseSchedule('C1 C2').error).toBe('The schedule has no read or write yet.');
    expect(parseSchedule('R1(A) R2(A) R3(A) R4(A) R5(A) R6(A) R7(A)').error).toMatch(/at most 6 transactions/);
  });
});

describe('conflict serializability', () => {
  it('a serializable schedule: one edge, one serial order', () => {
    const r = analyseSerializability(S('R1(A) W1(A) R2(A) W2(A) R1(B) W1(B) R2(B) W2(B)'));
    expect(r.edges).toEqual([{ from: 1, to: 2, reason: 'R1(A) (step 1) comes before W2(A) (step 4)' }]);
    expect(r).toMatchObject({ conflictSerializable: true, cycle: null, conflictOrders: [[1, 2]], viewSerializable: true });
  });
  it('the lost update has a cycle and is not even view serializable', () => {
    const r = analyseSerializability(S('R1(A) R2(A) W1(A) W2(A)'));
    expect(r.edges.map((e) => `${e.from}>${e.to}`)).toEqual(['1>2', '2>1']);
    expect(r.cycle).toEqual([1, 2, 1]);
    expect(r).toMatchObject({ conflictSerializable: false, conflictOrders: [], viewSerializable: false, viewOrder: null });
  });
  it('view serializable but not conflict serializable (blind writes)', () => {
    const r = analyseSerializability(S('R1(A) W2(A) W1(A) W3(A)'));
    expect(r.conflictSerializable).toBe(false);
    expect(r).toMatchObject({ viewSerializable: true, viewOrder: [1, 2, 3] });
    expect(r.blindWrites).toEqual(['W2(A)', 'W3(A)']);
    expect(r.readsFrom).toEqual(['T1 read 1 of A ← initial']);
    expect(r.finalWrites).toEqual(['A ← T3']);
  });
  it('three transactions: textbook precedence graph', () => {
    // R2(A) R1(B) W2(A) R3(A) W1(B) W3(A) R2(B) W2(B): T2→T3 (A), T1→T2 (B) → T1, T2, T3.
    const r = analyseSerializability(S('R2(A) R1(B) W2(A) R3(A) W1(B) W3(A) R2(B) W2(B)'));
    expect(r.edges.map((e) => `${e.from}>${e.to}`).sort()).toEqual(['1>2', '2>3']);
    expect(r.conflictOrders).toEqual([[1, 2, 3]]);
    expect(showOrder(r.conflictOrders[0]!)).toBe('T1 → T2 → T3');
  });
  it('no conflicts at all: every order works', () => {
    const r = analyseSerializability(S('R1(A) R2(A) R3(B)'));
    expect(r.edges).toEqual([]);
    expect(r.conflictOrderCount).toBe(6);
  });
  it('a longer cycle through three transactions', () => {
    const r = analyseSerializability(S('W1(A) R2(A) W2(B) R3(B) W3(C) R1(C)'));
    expect(r.cycle).toEqual([1, 2, 3, 1]);
  });
  it('aborted transactions are left out', () => {
    const r = analyseSerializability(S('R1(A) R2(A) W1(A) W2(A) A2 C1'));
    expect(r).toMatchObject({ considered: [1], aborted: [2], conflictSerializable: true });
  });
  it('the conflict-equivalent serial order gives the same view', () => {
    for (const text of ['R1(A) W1(A) R2(A) W2(A) R1(B) W1(B) R2(B) W2(B)', 'R2(A) R1(B) W2(A) R3(A) W1(B) W3(A) R2(B) W2(B)', 'R1(A) R2(B) W2(B) R1(B) W1(A)']) {
      const s = S(text);
      const r = analyseSerializability(s);
      expect(r.conflictSerializable).toBe(true);
      const serial = S(r.conflictOrders[0]!.flatMap((t) => s.ops.filter((o) => o.txn === t).map((o) => o.text)).join(' '));
      const again = analyseSerializability(serial);
      expect(again.readsFrom).toEqual(r.readsFrom);
      expect(again.finalWrites).toEqual(r.finalWrites);
    }
  });
});

describe('recoverability', () => {
  it('not recoverable: the reader commits first', () => {
    const r = analyseRecovery(S('R1(A) W1(A) R2(A) W2(A) C2 C1'));
    expect(r).toMatchObject({ classified: true, recoverable: false, cascadeless: false, strict: false, level: 'Not recoverable' });
    expect(r.reasons).toContain('Not recoverable: T2 commits (step 5) after reading A from T1, before T1 commits (step 6). A committed transaction cannot be undone.');
  });
  it('recoverable but not cascadeless: a dirty read', () => {
    const r = analyseRecovery(S('R1(A) W1(A) R2(A) W2(A) C1 C2'));
    expect(r.level).toBe('Recoverable');
    expect(r.reasons[1]).toBe('Not cascadeless: R2(A) (step 3) is a dirty read of A from T1, which has not committed yet. If T1 aborts, T2 must be rolled back too.');
  });
  it('cascadeless but not strict: overwriting uncommitted data', () => {
    const r = analyseRecovery(S('W1(A) W2(A) C1 C2'));
    expect(r.level).toBe('Cascadeless');
    expect(r.reasons[0]).toBe('Not strict: W2(A) (step 2) overwrites A written by T1 (step 1) before T1 has committed or aborted.');
  });
  it('strict', () => {
    expect(analyseRecovery(S('R1(A) W1(A) C1 R2(A) W2(A) C2')).level).toBe('Strict');
    expect(analyseRecovery(S('W1(A) A1 R2(A) C2')).level).toBe('Strict');
  });
  it('reading from a transaction that later aborts', () => {
    const r = analyseRecovery(S('W1(A) R2(A) C2 A1'));
    expect(r.level).toBe('Not recoverable');
    expect(r.reasons.join(' ')).toMatch(/but T1 then aborts \(step 4\)/);
    // The reader has not committed, so it can still be rolled back.
    expect(analyseRecovery(S('W1(A) R2(A) A1 R3(B) C3')).recoverable).toBe(true);
  });
  it('says when commits are missing', () => {
    const r = analyseRecovery(S('R1(A) W1(A) R2(A)'));
    expect(r).toMatchObject({ classified: false, level: 'Not classified' });
    expect(r.reasons[0]).toMatch(/Add the commits/);
  });
});
