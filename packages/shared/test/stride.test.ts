import { describe, expect, it } from 'vitest';
import { parseStride, solveStride, strideRng } from '../src/stride';

const run = (...a: Parameters<typeof parseStride>) => {
  const p = parseStride(...a);
  if (!p.values) throw new Error(p.error);
  return solveStride(p.values);
};

const gcd = (a: number, b: number): number => (b ? gcd(b, a % b) : a);

describe('Stride and lottery scheduling', () => {
  it('textbook (OSTEP): A 100, B 50, C 250 tickets with L = 10,000 give strides 100, 200, 40 and the run order A B C C C A C C', () => {
    const r = run('A 100\nB 50\nC 250', '8', '10000', '1');
    expect(r.rows.map((x) => x.stride)).toEqual([100, 200, 40]);
    expect(r.steps.map((s) => 'ABC'[s.run])).toEqual(['A', 'B', 'C', 'C', 'C', 'A', 'C', 'C']);
    expect(r.steps.map((s) => s.passBefore)).toEqual([
      [0, 0, 0],
      [100, 0, 0],
      [100, 200, 0],
      [100, 200, 40],
      [100, 200, 80],
      [100, 200, 120],
      [200, 200, 120],
      [200, 200, 160],
    ]);
    expect(r.rows.map((x) => x.finalPass)).toEqual([200, 200, 200]);
    expect(r.rows.map((x) => x.strideGot)).toEqual([2, 1, 5]);
    expect(r.strideEndGap).toBe(0);
  });

  it('the answer sentence and the ticket ranges', () => {
    const r = run('A 100, B 50, C 250', '16', '10000', '7');
    expect(r.total).toBe(400);
    expect(r.rows.map((x) => [x.from, x.to])).toEqual([
      [0, 99],
      [100, 149],
      [150, 399],
    ]);
    expect(r.rows.map((x) => x.strideGot)).toEqual([4, 2, 10]);
    expect(r.answer).toMatch(/^Over 16 quanta the fair shares are A 4, B 2, C 10\. Stride scheduling gives A 4, B 2, C 10 \(at most 0 off at the end\); lottery with seed 7 gives A \d+, B \d+, C \d+ \(at most [\d.]+ off\)\.$/);
  });

  it('every lottery winner holds the winning ticket, counts add up, and the same seed repeats the schedule', () => {
    const a = run('X 3\nY 5\nZ 2', '200', '30', '123');
    const b = run('X 3\nY 5\nZ 2', '200', '30', '123');
    const c = run('X 3\nY 5\nZ 2', '200', '30', '124');
    expect(a.steps.map((s) => s.ticket)).toEqual(b.steps.map((s) => s.ticket));
    expect(a.steps.map((s) => s.ticket)).not.toEqual(c.steps.map((s) => s.ticket));
    for (const s of a.steps) {
      const row = a.rows[s.lotteryRun]!;
      expect(s.ticket).toBeGreaterThanOrEqual(row.from);
      expect(s.ticket).toBeLessThanOrEqual(row.to);
    }
    expect(a.rows.reduce((s, x) => s + x.lotteryGot, 0)).toBe(200);
    expect(a.rows.reduce((s, x) => s + x.strideGot, 0)).toBe(200);
  });

  it('the seeded generator is uniform enough: 20,000 draws land evenly in 10 bins', () => {
    const r = strideRng(42);
    const bins = Array.from({ length: 10 }, () => 0);
    for (let i = 0; i < 20000; i++) bins[Math.floor(r() * 10)]!++;
    for (const b of bins) expect(Math.abs(b - 2000)).toBeLessThan(150);
  });

  it('random sets: stride gives exact shares after one full cycle, keeps passes within one stride, and never strays a full share from fair', () => {
    const r = strideRng(9);
    for (let trial = 0; trial < 150; trial++) {
      const n = 2 + Math.floor(r() * 4);
      const tickets = Array.from({ length: n }, () => 1 + Math.floor(r() * 12));
      const g = tickets.reduce(gcd);
      const cycle = tickets.reduce((s, t) => s + t, 0) / g;
      const lcm = tickets.reduce((a, b) => (a * b) / gcd(a, b));
      const text = tickets.map((t, i) => `P${i} ${t}`).join('\n');
      const out = run(text, String(cycle * 2), String(lcm), String(trial));
      out.rows.forEach((row, i) => expect(row.strideGot).toBe((2 * tickets[i]!) / g));
      const maxStride = Math.max(...out.rows.map((x) => x.stride));
      for (const s of out.steps) expect(Math.max(...s.passBefore) - Math.min(...s.passBefore)).toBeLessThanOrEqual(maxStride + 1e-9);
      // Brute-force check of the rule: the runner always had the smallest pass, first in the list on ties.
      for (const s of out.steps) {
        const min = Math.min(...s.passBefore);
        expect(s.run).toBe(s.passBefore.findIndex((p) => p === min));
      }
      expect(out.strideMaxGap).toBeLessThan(n);
    }
  });

  it('over many quanta lottery is usually further from fair than stride', () => {
    let worse = 0;
    for (let seed = 0; seed < 30; seed++) {
      const out = run('A 1\nB 1\nC 2', '200', '2', String(seed));
      expect(out.strideEndGap).toBe(0);
      if (out.lotteryEndGap > out.strideEndGap) worse++;
    }
    expect(worse).toBeGreaterThan(25);
  });

  it('every error message', () => {
    const e = (...a: Parameters<typeof parseStride>) => parseStride(...a).error;
    expect(e('A 100', '10', '1000', '1')).toBe('List at least two processes, one per line or separated by commas, as a name and its tickets, such as A 100.');
    expect(e('A 1,B 1,C 1,D 1,E 1,F 1,G 1,H 1,I 1', '10', '1000', '1')).toBe('Use at most 8 processes.');
    expect(e('A 100\n1B 5', '10', '1000', '1')).toBe('"1B 5" should be a name (a letter, then up to 7 letters or digits) and a number of tickets, such as A 100.');
    expect(e('A 100\nB 0', '10', '1000', '1')).toBe('B needs a whole number of tickets from 1 to 1000.');
    expect(e('A 100\nB 2.5', '10', '1000', '1')).toBe('B needs a whole number of tickets from 1 to 1000.');
    expect(e('A 100\na 5', '10', '1000', '1')).toBe('The name a is used twice.');
    expect(e('A 100\nB 5', '0', '1000', '1')).toBe('The number of time slices (quanta) is a whole number from 1 to 200.');
    expect(e('A 100\nB 5', '201', '1000', '1')).toBe('The number of time slices (quanta) is a whole number from 1 to 200.');
    expect(e('A 100\nB 5', '10', 'x', '1')).toBe('The large number L is a whole number from 1 to 10,00,000.');
    expect(e('A 100\nB 5', '10', '50', '1')).toBe('L must be at least the largest ticket count (100), so every stride is 1 or more.');
    expect(e('A 100\nB 5', '10', '1000', '')).toBe('The lottery seed is a whole number from 0 to 99,999.');
    expect(e('A 100\nB 5', '10', '1000', '100000')).toBe('The lottery seed is a whole number from 0 to 99,999.');
    expect(e('A: 100; B=5', '10', '1000', '0')).toBeUndefined();
  });
});
