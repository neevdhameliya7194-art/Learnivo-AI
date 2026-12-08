import { describe, expect, it } from 'vitest';
import { FP_FACTORS, FP_TYPES, parseFactors, parseFpCount, showFp, solveFp, type FpCounts } from '../src/fpoints';

const avg = (ei: number, eo: number, eq: number, ilf: number, eif: number): FpCounts => ({ ei: [0, ei, 0], eo: [0, eo, 0], eq: [0, eq, 0], ilf: [0, ilf, 0], eif: [0, eif, 0] });

describe('function point analysis', () => {
  it('the textbook project: all average, ratings adding to 46', () => {
    const r = solveFp(avg(32, 60, 24, 8, 2), 46);
    expect(r.rows.map((x) => x.subtotal)).toEqual([128, 300, 96, 80, 14]);
    expect(r.rows.map((x) => x.working)).toEqual(['32 × 4 = 128', '60 × 5 = 300', '24 × 4 = 96', '8 × 10 = 80', '2 × 7 = 14']);
    expect(r.ufp).toBe(618);
    expect(r.vaf).toBe(1.11);
    expect(r.fp).toBe(685.98);
    expect(r.answer).toBe('FP = 685.98 (UFP 618, VAF 1.11)');
    expect(r.lines.map((l) => l.text)).toEqual([
      'Unadjusted function points: UFP = 128 + 300 + 96 + 80 + 14 = 618',
      'Value adjustment factor: VAF = 0.65 + 0.01 × ΣFi = 0.65 + 0.01 × 46 = 1.11',
      'Function points: FP = UFP × VAF = 618 × 1.11 = 685.98',
      'The ratings can only move the count between 0.65 × UFP = 401.7 (all 0) and 1.35 × UFP = 834.3 (all 5).',
    ]);
  });

  it('mixed complexity', () => {
    const r = solveFp({ ei: [3, 4, 2], eo: [0, 5, 0], eq: [2, 0, 1], ilf: [1, 1, 1], eif: [0, 0, 0] }, 42);
    expect(r.rows.map((x) => x.working)).toEqual(['3 × 3 + 4 × 4 + 2 × 6 = 37', '5 × 5 = 25', '2 × 3 + 1 × 6 = 12', '1 × 7 + 1 × 10 + 1 × 15 = 32', '0']);
    expect(r.ufp).toBe(106);
    expect(r.vaf).toBe(1.07);
    expect(r.fp).toBe(113.42);
    expect(solveFp(avg(10, 0, 0, 0, 0), 0).fp).toBe(26);
    expect(solveFp(avg(10, 0, 0, 0, 0), 70).fp).toBe(54);
    expect(solveFp(avg(10, 0, 0, 0, 0), 35).answer).toBe('FP = 40 (UFP 40, VAF 1)');
  });

  it('reading counts and ratings', () => {
    expect(parseFpCount('24', 'External inputs').values).toEqual([0, 24, 0]);
    expect(parseFpCount(' 3, 4  2 ', 'External inputs').values).toEqual([3, 4, 2]);
    expect(parseFpCount('', 'External inputs').error).toBe('External inputs: type a count, or three counts for simple, average and complex.');
    expect(parseFpCount('3 4', 'External outputs').error).toBe('External outputs: type one count (all average) or three (simple, average, complex), not 2.');
    expect(parseFpCount('3 x 4', 'External outputs').error).toBe('External outputs: "x" is not a whole number.');
    expect(parseFpCount('2.5', 'External outputs').error).toBe('External outputs: "2.5" is not a whole number.');
    expect(parseFpCount('20000', 'External outputs').error).toBe('External outputs: use 10,000 or fewer of each.');
    expect(parseFactors('46')).toEqual({ sum: 46 });
    expect(parseFactors('3 3 3 3 3 3 3 3 3 3 3 3 3 3')).toEqual({ sum: 42, ratings: Array(14).fill(3) });
    expect(parseFactors('').error).toBe('Type the total of the 14 ratings (0 to 70), or the 14 ratings themselves.');
    expect(parseFactors('71').error).toBe('Fourteen ratings of at most 5 cannot add up to more than 70.');
    expect(parseFactors('3 3 3').error).toBe('There are 14 characteristics to rate, but 3 ratings were typed. Type all 14, or just their total.');
    expect(parseFactors('3 3 3 3 3 3 3 6 3 3 3 3 3 3').error).toBe('Each rating is from 0 (no influence) to 5 (essential), so 6 is too high.');
    expect(parseFactors('four').error).toBe('Ratings: "four" is not a whole number.');
    expect(FP_FACTORS.length).toBe(14);
    expect(FP_TYPES.map((t) => t.weights)).toEqual([[3, 4, 6], [4, 5, 7], [3, 4, 6], [7, 10, 15], [5, 7, 10]]);
    expect([showFp(685.98), showFp(40), showFp(1.105)]).toEqual(['685.98', '40', '1.11']);
  });

  it('random projects: counts add up, the adjustment stays within 35% and grows with the ratings', () => {
    let seed = 17;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    const three = (): [number, number, number] => [Math.floor(rnd() * 30), Math.floor(rnd() * 30), Math.floor(rnd() * 30)];
    const make = (): FpCounts => ({ ei: three(), eo: three(), eq: three(), ilf: three(), eif: three() });
    for (let t = 0; t < 400; t++) {
      const a = make();
      const b = make();
      const sum = Math.floor(rnd() * 71);
      const ra = solveFp(a, sum);
      const rb = solveFp(b, sum);
      const both = Object.fromEntries(FP_TYPES.map((x) => [x.id, a[x.id].map((v, i) => v + b[x.id][i]!)])) as FpCounts;
      expect(solveFp(both, sum).ufp).toBe(ra.ufp + rb.ufp);
      expect(ra.ufp).toBe(ra.rows.reduce((s, r) => s + r.subtotal, 0));
      expect(ra.fp).toBeGreaterThanOrEqual(ra.ufp * 0.65 - 0.006);
      expect(ra.fp).toBeLessThanOrEqual(ra.ufp * 1.35 + 0.006);
      expect(ra.fp).toBeCloseTo(ra.ufp * (0.65 + sum / 100), 1);
      if (sum < 70) expect(solveFp(a, sum + 1).fp).toBeGreaterThanOrEqual(ra.fp);
    }
  });
});
