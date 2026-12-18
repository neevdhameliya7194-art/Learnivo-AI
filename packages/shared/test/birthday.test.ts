import { describe, expect, it } from 'vitest';
import { bdPct, parseBirthday, solveBirthday } from '../src/birthday';

const run = (...a: Parameters<typeof parseBirthday>) => {
  const p = parseBirthday(...a);
  if (!p.values) throw new Error(p.error);
  return solveBirthday(p.values);
};

describe('Birthday problem', () => {
  it('textbook: 23 people and 365 days pass 50%', () => {
    const r = run('23', '365', '50');
    expect(r.exact).toBeCloseTo(0.507297, 6);
    expect(r.approx).toBeCloseTo(1 - Math.exp(-253 / 365), 12);
    expect(r.pairs).toBeCloseTo(253 / 365, 12);
    expect(r.needed).toBe(23);
    expect(r.neededApprox).toBeCloseTo(22.49, 2);
    expect(r.answer).toBe('With 23 people and 365 days, the chance that at least two share a day is 50.73%. A 50% chance needs a group of 23.');
  });

  it('known values: 57 people give 99%, 70 give 99.9%', () => {
    expect(run('57', '365', '99').needed).toBe(57);
    expect(run('57', '365', '99').exact).toBeCloseTo(0.990122, 6);
    expect(run('10', '365', '99.9').needed).toBe(70);
    expect(run('10', '365', '50').exact).toBeCloseTo(0.116948, 6);
  });

  it('pigeonhole: more people than days is certain, and one person never matches', () => {
    const r = run('367', '365', '50');
    expect(r.exact).toBe(1);
    expect(bdPct(r.exact)).toBe('100%');
    expect(run('1', '365', '50').exact).toBe(0);
    expect(run('3', '2', '99').needed).toBe(3);
  });

  it('matches brute-force counting for small d and n', () => {
    for (let d = 2; d <= 6; d++)
      for (let n = 1; n <= 5; n++) {
        let distinct = 0;
        const total = d ** n;
        for (let c = 0; c < total; c++) {
          const seen = new Set<number>();
          let x = c;
          for (let k = 0; k < n; k++) {
            seen.add(x % d);
            x = Math.floor(x / d);
          }
          if (seen.size === n) distinct++;
        }
        expect(run(String(n), String(d), '50').exact).toBeCloseTo(1 - distinct / total, 12);
      }
  });

  it('the needed group is the first size reaching the target, and the curve rises', () => {
    for (const [d, t] of [[365, 50], [1000, 25], [10000, 75], [1_000_000, 50]] as const) {
      const r = run('5', String(d), String(t));
      expect(run(String(r.needed), String(d), String(t)).exact).toBeGreaterThanOrEqual(t / 100);
      expect(run(String(r.needed - 1), String(d), String(t)).exact).toBeLessThan(t / 100);
      expect(Math.abs(r.needed - r.neededApprox)).toBeLessThan(2);
      for (let k = 1; k < r.curve.length; k++) expect(r.curve[k]![1]).toBeGreaterThanOrEqual(r.curve[k - 1]![1]);
    }
    expect(run('5', '1000000', '50').needed).toBe(1178);
  });

  it('formats percentages', () => {
    expect(bdPct(0.5)).toBe('50%');
    expect(bdPct(0.999995)).toBe('> 99.99%');
    expect(bdPct(1e-9)).toBe('< 0.0001%');
    expect(bdPct(0)).toBe('0%');
  });

  it('clear mistakes', () => {
    expect(parseBirthday('23', '1', '50').error).toBe('The number of days (or slots) is a whole number from 2 to 1,000,000.');
    expect(parseBirthday('23', '', '50').error).toBe('The number of days (or slots) is a whole number from 2 to 1,000,000.');
    expect(parseBirthday('0', '365', '50').error).toBe('The group size is a whole number from 1 to 100,000.');
    expect(parseBirthday('2.5', '365', '50').error).toBe('The group size is a whole number from 1 to 100,000.');
    expect(parseBirthday('23', '365', '100').error).toBe('The target chance is a percentage between 0 and 100, such as 50.');
    expect(parseBirthday('23', '365', '').error).toBe('The target chance is a percentage between 0 and 100, such as 50.');
    expect(parseBirthday('23', '1,000', '50%').values).toEqual({ n: 23, d: 1000, target: 50 });
  });
});
