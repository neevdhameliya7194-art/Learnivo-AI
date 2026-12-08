import { describe, expect, it } from 'vitest';
import { designCounter, parseCountSequence, type CounterResult } from '../src/counter';

/** Simulates the designed circuit for every state from its equations' 1-cells. */
function simulate(r: CounterResult, ff: 'D' | 'T' | 'JK', s: number): number {
  const v = (k: number) => (r.equations[k]!.sop === '1' || r.equations[k]!.ones.includes(s) ? 1 : 0);
  let next = 0;
  r.names.forEach((_, i) => {
    const shift = r.bits - 1 - i;
    const q = (s >> shift) & 1;
    const qn = ff === 'D' ? v(i) : ff === 'T' ? q ^ v(i) : v(2 * i) && v(2 * i + 1) ? 1 - q : v(2 * i) ? 1 : v(2 * i + 1) ? 0 : q;
    next |= qn << shift;
  });
  return next;
}

describe('synchronous counter design', () => {
  it('a 3-bit binary up counter with T flip-flops: T0 = 1, T1 = Q0, T2 = Q1Q0', () => {
    const r = designCounter([0, 1, 2, 3, 4, 5, 6, 7], 'T');
    expect(r.bits).toBe(3);
    expect(r.names).toEqual(['Q2', 'Q1', 'Q0']);
    expect(r.equations.map((e) => `${e.input} = ${e.sop}`)).toEqual(['T2 = Q1Q0', 'T1 = Q0', 'T0 = 1']);
    expect(r.unusedStates).toEqual([]);
    expect(r.rows[3]).toEqual({ present: 3, next: 4, values: ['1', '1', '1'] });
  });
  it('a mod-6 counter with JK flip-flops; unused states 6 and 7 are don’t-cares', () => {
    const r = designCounter([0, 1, 2, 3, 4, 5], 'JK');
    expect(r.inputs).toEqual(['J2', 'K2', 'J1', 'K1', 'J0', 'K0']);
    expect(r.unusedStates).toEqual([6, 7]);
    expect(r.equations.map((e) => `${e.input} = ${e.sop}`)).toEqual(['J2 = Q1Q0', 'K2 = Q0', "J1 = Q2'Q0", 'K1 = Q0', 'J0 = 1', 'K0 = 1']);
    expect(r.rows[5]!.values).toEqual(['X', '1', '0', 'X', 'X', '1']);
    expect(r.selfStarting).toBe(true);
  });
  it('the sequence 0 1 3 7 6 4 with D flip-flops; checks unused states 2 and 5', () => {
    const r = designCounter([0, 1, 3, 7, 6, 4], 'D');
    expect(r.unusedStates).toEqual([2, 5]);
    for (const row of r.rows) expect(simulate(r, 'D', row.present)).toBe(row.next);
    for (const u of r.unused) expect(simulate(r, 'D', u.state)).toBe(u.next);
  });
  it('random sequences and all three flip-flops: the designed circuit follows the sequence, and the lock-out report is right', () => {
    let seed = 5;
    const rnd = (n: number) => (seed = (seed * 1103515245 + 12345) % 2147483648) % n;
    let lockouts = 0;
    for (let t = 0; t < 300; t++) {
      const size = 1 << (2 + rnd(3));
      const pool = Array.from({ length: size }, (_, i) => i);
      for (let i = pool.length - 1; i > 0; i--) {
        const j = rnd(i + 1);
        [pool[i], pool[j]] = [pool[j]!, pool[i]!];
      }
      const seq = pool.slice(0, 2 + rnd(size - 1));
      for (const ff of ['D', 'T', 'JK'] as const) {
        const r = designCounter(seq, ff);
        for (const row of r.rows) expect(simulate(r, ff, row.present)).toBe(row.next);
        for (const u of r.unused) expect(simulate(r, ff, u.state)).toBe(u.next);
        // Lock-out: follow each unused state; it must reach the sequence unless reported.
        for (const s of r.unusedStates) {
          let x = s;
          for (let k = 0; k < 20 && !seq.includes(x); k++) x = simulate(r, ff, x);
          expect(r.lockOut.includes(s)).toBe(!seq.includes(x));
        }
        if (r.lockOut.length) lockouts++;
        expect(r.selfStarting).toBe(r.lockOut.length === 0);
      }
    }
    expect(lockouts).toBeGreaterThan(5);
  });
  it('reads a sequence and rejects mistakes', () => {
    expect(parseCountSequence('0, 1, 3 → 7 > 6 - 4').states).toEqual([0, 1, 3, 7, 6, 4]);
    expect(parseCountSequence('5').error).toContain('at least 2 states');
    expect(parseCountSequence('0 1 a').error).toContain('whole numbers');
    expect(parseCountSequence('0 16').error).toContain('more than 4 flip-flops');
    expect(parseCountSequence('0 1 0').error).toContain('0 appears twice');
    expect(designCounter([0, 1], 'D').bits).toBe(2);
  });
});
