import { describe, expect, it } from 'vitest';
import { parseRelPlan, relPlanVelocities, solveRelPlan } from '../src/relplan';

const run = (...a: Parameters<typeof parseRelPlan>) => {
  const p = parseRelPlan(...a);
  if (!p.values) throw new Error(p.error);
  return solveRelPlan(p.values);
};

describe('Release planning from velocity', () => {
  it('worst three, mean and best three', () => {
    expect(relPlanVelocities([18, 22, 20, 25, 17, 21])).toEqual({ low: (17 + 18 + 20) / 3, mean: 20.5, high: (21 + 22 + 25) / 3 });
    expect(relPlanVelocities([10, 20])).toEqual({ low: 10, mean: 15, high: 20 });
    expect(relPlanVelocities([12])).toEqual({ low: 12, mean: 12, high: 12 });
  });

  it('a ten-item backlog over four sprints', () => {
    const r = run('18 22 20 25 17 21', 'Login:5 Search:8 Cart:13 Pay:8 Orders:5 Reviews:13 Wishlist:8 Coupons:5 Chat:13 Reports:8', '4');
    expect(r.backlog).toBe(86);
    expect(r.capLow).toBeCloseTo(73.333, 3);
    expect(r.capHigh).toBeCloseTo(90.667, 3);
    expect(r.items.map((x) => x.verdict)).toEqual(['will', 'will', 'will', 'will', 'will', 'will', 'will', 'will', 'might', 'might']);
    expect(r.items.map((x) => x.sprint)).toEqual([1, 1, 2, 2, 2, 3, 3, 4, 4, 5]);
    expect([r.needHigh, r.needMean, r.needLow]).toEqual([4, 5, 5]);
    expect(r.answer).toBe('In 4 sprints: 8 items will be done, 2 might be, 0 will not. Velocity 18.33 / 20.5 / 22.67 points (worst three / mean / best three); the whole backlog of 86 points needs 4 to 5 sprints.');
    expect(r.items[9]!.note).toBe('Item 10, Reports (8 points): running total 86; more than 73.33 but ≤ 4 × 22.67 = 90.67, so it might be done. At the expected 20.5 points a sprint it is done in sprint 5.');
  });

  it('unnamed items, a "will not" item and a too-big item', () => {
    const r = run('8 10 9 7', '3 5 2 8 5 3 5', '3');
    expect(r.items.map((x) => x.name)).toEqual(['#1', '#2', '#3', '#4', '#5', '#6', '#7']);
    expect(r.items.map((x) => x.verdict)).toEqual(['will', 'will', 'will', 'will', 'will', 'might', 'wont']);
    expect(r.answer).toBe('In 3 sprints: 5 items will be done, 1 might be, 1 will not. Velocity 8 / 8.5 / 9 points (worst three / mean / best three); the whole backlog of 31 points needs 4 sprints.');
    expect(run('12 30 15 28 10', 'Sync:20 Offline:13', '3').items[0]!.note).toBe('Item 1, Sync (20 points): running total 20; ≤ 3 × 12.33 = 37, so it will be done even at the slow pace. At the expected 19 points a sprint it is done in sprint 2. It is bigger than one sprint at 19 points: split it.');
  });

  it('agrees with a direct count on random backlogs; more sprints never move an item to a worse group', () => {
    let seed = 3;
    const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
    const rank = { will: 0, might: 1, wont: 2 } as const;
    for (let t = 0; t < 150; t++) {
      const vel = Array.from({ length: 1 + Math.floor(rnd() * 8) }, () => 5 + Math.floor(rnd() * 30));
      const pts = Array.from({ length: 1 + Math.floor(rnd() * 12) }, () => [1, 2, 3, 5, 8, 13, 21][Math.floor(rnd() * 7)]!);
      const n = 1 + Math.floor(rnd() * 6);
      const r = run(vel.join(' '), pts.join(' '), String(n));
      const s = [...vel].sort((a, b) => a - b);
      const low = s.length < 3 ? s[0]! : (s[0]! + s[1]! + s[2]!) / 3;
      const high = s.length < 3 ? s[s.length - 1]! : (s[s.length - 1]! + s[s.length - 2]! + s[s.length - 3]!) / 3;
      expect(r.low).toBeCloseTo(low, 9);
      expect(r.high).toBeCloseTo(high, 9);
      expect(r.low).toBeLessThanOrEqual(r.mean + 1e-9);
      expect(r.mean).toBeLessThanOrEqual(r.high + 1e-9);
      let sum = 0;
      r.items.forEach((x, i) => {
        sum += pts[i]!;
        expect(x.total).toBe(sum);
        expect(x.verdict).toBe(sum <= n * low + 1e-9 ? 'will' : sum <= n * high + 1e-9 ? 'might' : 'wont');
        // Sprint k holds totals in ((k − 1)·mean, k·mean].
        expect(x.sprint * r.mean).toBeGreaterThanOrEqual(sum - 1e-9);
        if (x.sprint > 1) expect((x.sprint - 1) * r.mean).toBeLessThan(sum);
        if (i > 0) expect(rank[x.verdict]).toBeGreaterThanOrEqual(rank[r.items[i - 1]!.verdict]);
      });
      expect(r.needLow).toBeGreaterThanOrEqual(r.needMean);
      expect(r.needMean).toBeGreaterThanOrEqual(r.needHigh);
      const more = run(vel.join(' '), pts.join(' '), String(n + 1));
      more.items.forEach((x, i) => expect(rank[x.verdict]).toBeLessThanOrEqual(rank[r.items[i]!.verdict]));
    }
  });

  it('clear mistakes', () => {
    expect(parseRelPlan(' ', '5', '2').error).toBe('Type the velocity of each finished sprint, such as 18 22 20 25.');
    expect(parseRelPlan('18 x', '5', '2').error).toBe('"x" is not a velocity. Use story points above 0 and at most 1000.');
    expect(parseRelPlan('0', '5', '2').error).toBe('"0" is not a velocity. Use story points above 0 and at most 1000.');
    expect(parseRelPlan(Array(13).fill('5').join(' '), '5', '2').error).toBe('Use at most 12 past sprints.');
    expect(parseRelPlan('18', '', '2').error).toBe('Type the backlog in priority order, such as Login:5 Search:8 Cart:13 (or just the points).');
    expect(parseRelPlan('18', Array(21).fill('5').join(' '), '2').error).toBe('Use at most 20 backlog items.');
    expect(parseRelPlan('18', 'Login:five', '2').error).toBe('"Login:five" should be points, or a short name, a colon and points, such as Login:5.');
    expect(parseRelPlan('18', 'Login:0', '2').error).toBe('Item "Login:0" needs more than 0 and at most 100 points.');
    expect(parseRelPlan('18', 'Big:101', '2').error).toBe('Item "Big:101" needs more than 0 and at most 100 points.');
    expect(parseRelPlan('18', '5', '0').error).toBe('The release must have a whole number of sprints from 1 to 20.');
    expect(parseRelPlan('18', '5', '2.5').error).toBe('The release must have a whole number of sprints from 1 to 20.');
  });
});
