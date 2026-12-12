import { describe, expect, it } from 'vitest';
import { parsePutnam, putnamEffort, putnamEffortBy, putnamStaff, solvePutnam } from '../src/putnam';

const run = (L: string, c: string, td: string, td2: string) => {
  const r = parsePutnam(L, c, td, td2);
  if (!r.values) throw new Error(r.error);
  return solvePutnam(r.values);
};

describe('Putnam resource allocation model', () => {
  it('100,000 lines, C = 10,000, two years: K = 62.5 person-years', () => {
    const r = run('100000', '10000', '2', '1.8');
    expect(r.plan.effort).toBeCloseTo(62.5, 12);
    expect(r.plan.devEffort).toBeCloseTo(62.5 * (1 - Math.exp(-0.5)), 12);
    expect(r.plan.peak).toBeCloseTo(62.5 / (2 * Math.sqrt(Math.E)), 12);
    expect(r.plan.difficulty).toBeCloseTo(15.625, 12);
    expect(r.plan.buildup).toBeCloseTo(7.8125, 12);
    expect(r.other.effort).toBeCloseTo(62.5 * (2 / 1.8) ** 4, 10);
    expect(r.impossible).toBe(false);
    expect(r.answer).toBe('K = 62.5 person-years, 24.59 of them before delivery at 2 years, with a peak of 18.95 people. In 1.8 years: 95.26 person-years (×1.524).');
    expect(r.steps[0]).toBe('Software equation: L = C · K^(1/3) · td^(4/3), so K = (L/C)³ / td⁴ = (100000/10000)³ / 2⁴ = 62.5 person-years over the whole life cycle.');
    expect(r.steps[4]).toContain('1.524 times the effort');
  });

  it('a longer schedule needs less effort, and a squeeze under 75% is flagged', () => {
    const longer = run('50,000', '5000', '2', '2.5');
    expect(longer.ratio).toBeCloseTo(0.4096, 12);
    expect(longer.steps[4]).toContain('only 0.4096 of the effort');
    const same = run('50000', '5000', '2', '2');
    expect(same.ratio).toBe(1);
    expect(same.steps[4]).toContain('the same effort');
    const squeeze = run('50000', '5000', '2', '1.4');
    expect(squeeze.impossible).toBe(true);
    expect(squeeze.steps).toHaveLength(6);
    expect(squeeze.steps[5]).toBe("1.4 years is less than 75% of 2 years: Putnam's studies treat a squeeze this hard as impossible in practice.");
    expect(run('50000', '5000', '2', '1.5').impossible).toBe(false);
  });

  it('the Rayleigh curve: peak at td, area K, and the software equation recovers L (random inputs)', () => {
    let seed = 5;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 200; t++) {
      const L = Math.round(1000 + rnd() * 500000);
      const c = Math.round(1000 + rnd() * 27000);
      const td = 0.5 + rnd() * 3;
      const r = solvePutnam({ size: L, c, td, td2: td * (0.6 + rnd()) });
      const K = r.plan.effort;
      // L = C K^(1/3) td^(4/3)
      expect((c * Math.cbrt(K) * td ** (4 / 3)) / L).toBeCloseTo(1, 9);
      // Staff is largest at td and equals the peak there.
      expect(putnamStaff(K, td, td) / r.plan.peak).toBeCloseTo(1, 9);
      expect(putnamStaff(K, td, td * 0.98)).toBeLessThan(r.plan.peak);
      expect(putnamStaff(K, td, td * 1.02)).toBeLessThan(r.plan.peak);
      // Trapezium-rule area under m(t) matches E(t), and tends to K.
      const steps = 4000;
      const end = 2 * td;
      let area = 0;
      for (let i = 0; i < steps; i++) {
        const a = (i / steps) * end;
        const b = ((i + 1) / steps) * end;
        area += ((putnamStaff(K, td, a) + putnamStaff(K, td, b)) / 2) * (b - a);
      }
      expect(area / putnamEffortBy(K, td, end)).toBeCloseTo(1, 5);
      expect(putnamEffortBy(K, td, 50 * td) / K).toBeCloseTo(1, 9);
      // Fourth-power law.
      expect(r.ratio).toBeCloseTo((td / r.input.td2) ** 4, 9);
      expect(putnamEffort(L, c, r.input.td2) / r.other.effort).toBeCloseTo(1, 9);
    }
  });

  it('rejects bad input with friendly messages', () => {
    expect(parsePutnam('50', '5000', '2', '2').error).toBe('The size must be between 100 and 10,000,000 lines of code.');
    expect(parsePutnam('abc', '5000', '2', '2').error).toBe('The size must be between 100 and 10,000,000 lines of code.');
    expect(parsePutnam('5000', '20', '2', '2').error).toBe('The productivity parameter C must be between 100 and 100,000.');
    expect(parsePutnam('5000', '', '2', '2').error).toBe('The productivity parameter C must be between 100 and 100,000.');
    expect(parsePutnam('5000', '5000', '0', '2').error).toBe('The delivery time td must be more than 0 and at most 10 years.');
    expect(parsePutnam('5000', '5000', '11', '2').error).toBe('The delivery time td must be more than 0 and at most 10 years.');
    expect(parsePutnam('5000', '5000', '2', '-1').error).toBe('The delivery time to compare must be more than 0 and at most 10 years.');
    expect(parsePutnam('1,000', '5000', '2', '3').values).toEqual({ size: 1000, c: 5000, td: 2, td2: 3 });
  });
});
