import { describe, expect, it } from 'vitest';
import { insulatorShares, parseInsulator, solveInsulator } from '../src/insulators';

const base = { discs: '3', line: '33', k: '0.11', g: '0', limit: '15' };
const run = (f: Partial<typeof base> = {}) => {
  const p = parseInsulator({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveInsulator(p.values);
};
const error = (f: Partial<typeof base>) => parseInsulator({ ...base, ...f }).error;

/** Node voltages of the capacitor network by Gaussian elimination. */
function network(n: number, k: number, g: number): number[] {
  const m = n - 1;
  const A = Array.from({ length: m }, () => Array<number>(m + 1).fill(0));
  for (let i = 0; i < m; i++) {
    A[i]![i] = 2 + k + g;
    if (i) A[i]![i - 1] = -1;
    if (i + 1 < m) A[i]![i + 1] = -1;
    else A[i]![m]! += 1; // the last pin is joined to the line through one disc
    A[i]![m]! += g;
  }
  for (let p = 0; p < m; p++) for (let r = 0; r < m; r++) if (r !== p) { const f = A[r]![p]! / A[p]![p]!; for (let c = p; c <= m; c++) A[r]![c]! -= f * A[p]![c]!; }
  const u = [0, ...A.map((row, i) => row[m]! / row[i]!), 1];
  return u.slice(1).map((x, i) => x - u[i]!);
}

describe('String of insulators', () => {
  it('textbook: three discs, 33 kV, pin-to-tower 11%', () => {
    const r = run();
    // V2 = 1.11 V1, V3 = V2 + 0.11 (V1 + V2) = 1.3421 V1; efficiency 3.4521 / (3 × 1.3421).
    expect(r.ratio[1]).toBeCloseTo(1.11, 10);
    expect(r.ratio[2]).toBeCloseTo(1.3421, 10);
    expect(r.volts[0]).toBeCloseTo(5.519, 3);
    expect(r.volts[1]).toBeCloseTo(6.126, 3);
    expect(r.volts[2]).toBeCloseTo(7.407, 3);
    expect(r.efficiency).toBeCloseTo(0.8574, 4);
    expect(r.answer).toBe('The disc next to the line carries 7.407 kV, within its limit of 15 kV. String efficiency 85.74%.');
  });

  it('the capacitor network solved as linear equations gives the same shares', () => {
    for (let n = 2; n <= 12; n++)
      for (const k of [0, 0.05, 0.1, 0.33, 1])
        for (const g of [0, 0.02, 0.1, 0.7]) {
          const mine = insulatorShares(n, k, g);
          network(n, k, g).forEach((x, i) => expect(mine[i]).toBeCloseTo(x, 7));
          expect(mine.reduce((a, b) => a + b, 0)).toBeCloseTo(1, 7);
        }
  });

  it('no leakage shares evenly; more leakage or more discs lower the efficiency', () => {
    expect(run({ k: '0' }).efficiency).toBeCloseTo(1, 10);
    expect(run({ k: '0' }).answer).toBe('Every disc carries 6.351 kV, within its limit of 15 kV. String efficiency 100%.');
    let last = 2;
    for (const k of ['0', '0.05', '0.1', '0.2', '0.5']) { const e = run({ k }).efficiency; expect(e).toBeLessThan(last); last = e; }
    last = 2;
    for (let n = 1; n <= 12; n++) { const e = run({ discs: String(n) }).efficiency; expect(e).toBeLessThan(last); last = e; }
  });

  it('a guard ring evens out the shares, and limits', () => {
    expect(run({ discs: '5', g: '0.05' }).efficiency).toBeGreaterThan(run({ discs: '5' }).efficiency);
    const r = run({ line: '90', discs: '5' });
    expect(r.safe).toBe(false);
    expect(r.answer).toContain('more than its limit of 15 kV');
    // At the highest line voltage the worst disc is exactly at its limit.
    expect(Math.max(...run({ discs: '5', line: String(r.maxLine) }).volts)).toBeCloseTo(15, 9);
    const n = r.needed!;
    expect(Math.max(...insulatorShares(n, 0.11, 0)) * r.phase).toBeLessThanOrEqual(15);
    expect(Math.max(...insulatorShares(n - 1, 0.11, 0)) * r.phase).toBeGreaterThan(15);
    expect(run({ line: '132' }).needed).toBeNull();
    // A very long string still leaves the share 1 − 1/x on the last disc, with x + 1/x = 2 + K.
    const x = (2.11 + Math.sqrt(2.11 ** 2 - 4)) / 2;
    expect(insulatorShares(30, 0.11, 0)[29]).toBeCloseTo(1 - 1 / x, 3);
    expect((132 / Math.sqrt(3)) * (1 - 1 / x)).toBeGreaterThan(15);
    expect(run({ discs: '1' }).answer).toBe('The only disc carries 19.05 kV, more than its limit of 15 kV. String efficiency 100%.');
    expect(run({ discs: '4', k: '0', g: '0.1' }).answer).toContain('The disc next to the tower carries');
  });

  it('mistakes', () => {
    expect(error({ discs: '13' })).toBe('The number of discs must be a whole number from 1 to 12.');
    expect(error({ line: '' })).toBe('The line voltage must be 1 to 1200 kV.');
    expect(error({ k: '1.2' })).toBe('The pin-to-tower ratio must be 0 to 1.');
    expect(error({ g: '-0.1' })).toBe('The guard-ring ratio must be 0 to 1.');
    expect(error({ limit: '0' })).toBe('The limit of one disc must be 1 to 100 kV.');
  });
});
