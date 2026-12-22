import { describe, expect, it } from 'vitest';
import { parseCoupon, solveCoupon } from '../src/coupon';

const base = { n: '6', have: '0', goal: '6', t: '13', target: '90', seed: '1' };
const run = (f: Partial<typeof base>) => {
  const p = parseCoupon({ ...base, ...f });
  if (!p.values) throw new Error(p.error);
  return solveCoupon(p.values);
};
const error = (f: Partial<typeof base>) => parseCoupon({ ...base, ...f }).error;
const choose = (n: number, k: number): number => (k === 0 ? 1 : (choose(n - 1, k - 1) * n) / k);

describe('Coupon collector', () => {
  it('all six faces of a die: 14.7 rolls, variance 38.99', () => {
    const r = run({});
    expect(r.mean).toBeCloseTo(14.7, 12);
    expect(r.sd ** 2).toBeCloseTo(38.99, 10);
    expect(r.chance).toBeCloseTo(0.5139, 3);
    expect(r.answer).toBe('All 6 coupons take 14.7 packets on average. After 13, the chance of being finished is 51.39%.');
  });

  it('agrees with inclusion–exclusion for a full set', () => {
    for (const n of [2, 5, 10, 15]) {
      const r = run({ n: String(n), goal: String(n), t: '100' });
      for (let t = 1; t <= 100; t++) {
        let p = 0;
        for (let k = 0; k < n; k++) p += (-1) ** k * choose(n, k) * ((n - k) / n) ** t;
        expect(r.done[t]).toBeCloseTo(p, 9);
      }
    }
  });

  it('agrees with listing every sequence of packets, with some in hand and a smaller goal', () => {
    for (const [n, have, goal] of [[4, 0, 3], [4, 2, 4], [5, 1, 3], [3, 0, 3]] as const) {
      const r = run({ n: String(n), have: String(have), goal: String(goal), t: '6' });
      let good = 0;
      for (let s = 0; s < n ** 6; s++) {
        const seen = new Set(Array.from({ length: have }, (_, i) => i));
        for (let k = 0, x = s; k < 6; k++, x = Math.floor(x / n)) seen.add(x % n);
        if (seen.size >= goal) good++;
      }
      expect(r.chance).toBeCloseTo(good / n ** 6, 12);
    }
  });

  it('mean and spread match the exact distribution, and the need is the first t that is enough', () => {
    for (const [n, have, goal] of [[10, 0, 10], [20, 5, 18], [60, 0, 60]] as const) {
      const r = run({ n: String(n), have: String(have), goal: String(goal), t: '2000' });
      // E[T] = Σ P(T > t) and E[T²] = Σ (2t + 1) P(T > t)
      const mean = r.done.reduce((a, p) => a + 1 - p, 0);
      const square = r.done.reduce((a, p, t) => a + (2 * t + 1) * (1 - p), 0);
      expect(r.mean).toBeCloseTo(mean, 6);
      expect(r.sd ** 2).toBeCloseTo(square - mean * mean, 3);
      expect(r.done[r.need]).toBeGreaterThanOrEqual(0.9);
      expect(r.done[r.need - 1]).toBeLessThan(0.9);
    }
  });

  it('runs repeat, end at the goal, and average close to the expected number', () => {
    expect(run({ seed: '7' }).run).toEqual(run({ seed: '7' }).run);
    let sum = 0;
    for (let seed = 1; seed <= 3000; seed++) {
      const r = run({ seed: String(seed) }).run;
      expect(r.at(-1)).toMatchObject({ fresh: true, have: 6 });
      expect(new Set(r.map((x) => x.coupon)).size).toBe(6);
      sum += r.length;
    }
    // Standard error 6.24/√3000 = 0.114
    expect(Math.abs(sum / 3000 - 14.7)).toBeLessThan(0.45);
  });

  it('the curve covers everything the chart draws, and never falls', () => {
    for (const f of [{ t: '1' }, { goal: '1', t: '1' }, { n: '60', goal: '60', t: '1' }]) {
      const r = run(f);
      expect(r.done.length).toBeGreaterThan(Math.max(5, Math.ceil(r.mean + 6 * r.sd)));
      for (let i = 1; i < r.done.length; i++) expect(r.done[i]).toBeGreaterThanOrEqual(r.done[i - 1]! - 1e-12);
    }
  });

  it('wording and mistakes', () => {
    expect(run({ have: '5' }).lines[1]).toBe('Only one more is needed: 6/1 = 6 packets on average.');
    expect(run({ goal: '4', have: '1', t: '3' }).answer).toContain('4 different coupons out of 6 take 4.7 packets on average, with 1 already in hand.');
    expect(error({ n: '1' })).toBe('The number of different coupons must be 2 to 60.');
    expect(error({ goal: '7' })).toBe('The goal must be 1 to 6 different coupons.');
    expect(error({ have: '6' })).toBe('The number already in hand must be 0 to 5, below the goal.');
    expect(error({ t: '0' })).toBe('The number of packets must be 1 to 2000.');
    expect(error({ target: '100' })).toBe('The wanted chance must be 1 to 99.9 percent.');
    expect(error({ seed: '' })).toBe('The run number must be 1 to 9999.');
  });
});
