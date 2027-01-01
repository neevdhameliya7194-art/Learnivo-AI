import { describe, expect, it } from 'vitest';
import { parseDram, showDramTime, solveDram } from '../src/dramrefresh';

const run = (...a: Parameters<typeof parseDram>) => {
  const p = parseDram(...a);
  if (!p.values) throw new Error(p.error);
  return solveDram(p.values);
};

describe('DRAM refresh', () => {
  it('2048 rows, 4 ms, 100 ns per row: textbook numbers', () => {
    const r = run('2048', '4', '100', '1');
    expect(r.busyNs).toBeCloseTo(204800, 6);
    expect(r.overhead).toBeCloseTo(5.12, 9);
    expect(r.intervalNs).toBeCloseTo(1953.125, 6);
    expect(r.answer).toBe('Refreshing 2048 rows takes 204.8 µs of every 4 ms, an overhead of 5.12%. Distributed refresh issues one row refresh every 1.953 µs; burst refresh blocks memory for 204.8 µs at once.');
    expect(r.lines[2]).toBe('Overhead = 204.8 µs ÷ 4 ms = 5.12%, so the memory is free 94.88% of the time.');
  });

  it('8K rows in 64 ms, and chips refreshed one after another', () => {
    const r = run('8K', '64', '50', '1');
    expect(r.input.rows).toBe(8192);
    expect(r.overhead).toBeCloseTo(0.64, 9);
    expect(showDramTime(r.intervalNs)).toBe('7.813 µs');
    const g = run('1024', '2', '100', '4');
    expect(g.overhead).toBeCloseTo(20.48, 9);
    expect(g.lines[0]).toBe('Row refreshes per period = 1024 × 4 chips = 4096.');
    expect(g.perSecond).toBe(2048000);
  });

  it('a distributed schedule never overlaps and adds up to the busy time (random chips)', () => {
    let seed = 13;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    let done = 0;
    for (let t = 0; t < 300; t++) {
      const rows = 2 ** (6 + Math.floor(rnd() * 8));
      const period = [1, 2, 4, 8, 16, 32, 64][Math.floor(rnd() * 7)]!;
      const rowNs = 10 + Math.floor(rnd() * 300);
      const groups = 1 + Math.floor(rnd() * 4);
      const p = parseDram(String(rows), String(period), String(rowNs), String(groups));
      if (!p.values) {
        expect(rows * groups * rowNs).toBeGreaterThanOrEqual(period * 1e6);
        continue;
      }
      done++;
      const r = solveDram(p.values);
      const n = rows * groups;
      let busy = 0;
      let end = 0;
      let overlap = false;
      for (let k = 0; k < n; k++) {
        const start = k * r.intervalNs;
        if (start < end - 1e-6) overlap = true;
        end = start + rowNs;
        busy += rowNs;
      }
      expect(overlap).toBe(false);
      expect(end).toBeLessThanOrEqual(period * 1e6 + 1e-6);
      expect(busy).toBeCloseTo(r.busyNs, 6);
      expect(r.overhead).toBeCloseTo((busy / (period * 1e6)) * 100, 9);
    }
    expect(done).toBeGreaterThan(200);
  });

  it('clear mistakes', () => {
    expect(parseDram('0', '4', '100', '1').error).toBe('The number of rows must be a whole number from 1 to 1,048,576 (8K means 8192).');
    expect(parseDram('2.5', '4', '100', '1').error).toBe('The number of rows must be a whole number from 1 to 1,048,576 (8K means 8192).');
    expect(parseDram('2048', '0', '100', '1').error).toBe('The refresh period must be a number from 0.001 to 1,000 ms.');
    expect(parseDram('2048', '4', 'x', '1').error).toBe('The time to refresh one row must be a number from 0.1 to 100,000 ns.');
    expect(parseDram('2048', '4', '100', '0').error).toBe('The number of chips refreshed one after another must be a whole number from 1 to 64.');
    expect(parseDram('64K', '4', '100', '1').error).toBe('Refreshing takes 6.554 ms, longer than the 4 ms period, so the memory could never keep its data.');
  });
});
