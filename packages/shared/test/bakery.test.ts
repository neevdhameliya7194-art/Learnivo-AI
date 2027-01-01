import { describe, expect, it } from 'vitest';
import { parseBakery, solveBakery } from '../src/bakery';

const run = (...a: Parameters<typeof parseBakery>) => {
  const p = parseBakery(...a);
  if (!p.values) throw new Error(p.error);
  return solveBakery(p.values);
};

describe("Lamport's bakery algorithm", () => {
  it('two processes take turns by ticket', () => {
    const r = run('2', 'P1 P1 P1 P1 P1 P2 P2 P2 P2 P2 P1 P2');
    expect(r.rows[4]!.note).toBe('P1 passes P2 (P2 has no ticket) and enters the critical section.');
    expect(r.rows[7]!.note).toBe('P2 takes ticket 2.');
    expect(r.rows[9]!.note).toBe('P2 waits: P1 goes first, (1, 1) < (2, 2).');
    expect(r.rows[10]!.note).toBe('P1 leaves the critical section and sets number[1] = 0.');
    expect(r.rows[11]!.note).toBe('P2 passes P1 (P1 has no ticket) and enters the critical section.');
    expect(r.entries).toEqual([
      { who: 1, step: 5, ticket: 1 },
      { who: 2, step: 12, ticket: 2 },
    ]);
    expect(r.waits).toBe(1);
    expect(r.answer).toBe('2 entries into the critical section: P1 at step 5 (ticket 1), P2 at step 12 (ticket 2). Never two at once; P2 is in the critical section now.');
  });

  it('equal tickets are broken by process number', () => {
    const r = run('2', 'P1 P2 P1 P2 P1 P2 P1 P2 P1 P2');
    expect(r.rows[5]!.number).toEqual([1, 1]);
    expect(r.rows[8]!.note).toBe('P1 passes P2 ((1, 1) < (1, 2)) and enters the critical section.');
    expect(r.rows[9]!.note).toBe('P2 waits: P1 goes first, (1, 1) < (1, 2).');
    expect(r.answer).toBe('1 entry into the critical section: P1 at step 9 (ticket 1). Never two at once; P1 is in the critical section now and P2 is waiting.');
  });

  it('waits while another process is choosing', () => {
    const r = run('2', 'P1 P2 P2 P1 P1 P1 P1 P2 P2 P1 P2');
    expect(r.rows[6]!.note).toBe('P1 waits: P2 is still choosing a ticket.');
    expect(r.rows[9]!.note).toBe('P1 passes P2 ((1, 1) < (1, 2)) and enters the critical section.');
    expect(r.rows[10]!.note).toBe('P2 waits: P1 goes first, (1, 1) < (1, 2).');
  });

  it('never lets two processes into the critical section on random schedules, and is first-come first-served by ticket', () => {
    let seed = 21;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let total = 0;
    for (let t = 0; t < 400; t++) {
      const n = 2 + Math.floor(rnd() * 4);
      const steps = Array.from({ length: 48 }, () => 1 + Math.floor(rnd() * n));
      const r = solveBakery({ n, steps });
      expect(r.maxTogether).toBeLessThanOrEqual(1);
      for (const row of r.rows) {
        expect(row.inCs.length).toBeLessThanOrEqual(1);
        // A process in the critical section holds the smallest (ticket, id) of all ticket holders that are done choosing.
        if (row.inCs.length) {
          const i = row.inCs[0]! - 1;
          for (let j = 0; j < n; j++) if (j !== i && row.phase[j] === 'check') expect(row.number[i]! < row.number[j]! || (row.number[i] === row.number[j] && i < j)).toBe(true);
        }
      }
      total += r.entries.length;
    }
    expect(total).toBeGreaterThan(100);
  });

  it('rejects bad input with friendly messages', () => {
    expect(parseBakery('1', 'P1').error).toBe('Use 2 to 5 processes.');
    expect(parseBakery('6', 'P1').error).toBe('Use 2 to 5 processes.');
    expect(parseBakery('', 'P1').error).toBe('Use 2 to 5 processes.');
    expect(parseBakery('2', ' ').error).toBe('Type the order the processes run in, such as P1 P2 P1.');
    expect(parseBakery('2', Array(49).fill('P1').join(' ')).error).toBe('Use at most 48 steps.');
    expect(parseBakery('2', 'P1 P3').error).toBe('"P3" is not a process. Use P1 to P2.');
    expect(parseBakery('3', 'P1 Q2').error).toBe('"Q2" is not a process. Use P1 to P3.');
    expect(parseBakery('3', 'p1, 2 P3').values).toEqual({ n: 3, steps: [1, 2, 3] });
  });
});
