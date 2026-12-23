import { describe, expect, it } from 'vitest';
import { budgetMinutes, parseBudget, solveBudget } from '../src/errbudget';

const run = (...a: Parameters<typeof parseBudget>) => {
  const p = parseBudget(...a);
  if (!p.values) throw new Error(p.error);
  return solveBudget(p.values);
};

describe('error budget', () => {
  it('the well-known downtimes and burn-rate limits', () => {
    expect(budgetMinutes(99, 30)).toBeCloseTo(432, 9);
    expect(budgetMinutes(99.9, 30)).toBeCloseTo(43.2, 9);
    expect(budgetMinutes(99.99, 30)).toBeCloseTo(4.32, 9);
    expect(budgetMinutes(99.999, 365)).toBeCloseTo(5.256, 9);
    const l = run('99.9', '30', '1 1 1').limits;
    [14.4, 6, 1].forEach((v, i) => expect(l[i]).toBeCloseTo(v, 9));
  });

  it('two incidents worked by hand', () => {
    const r = run('99.9', '30', '3 20 100\n10 120 5');
    expect(r.rows.map((x) => [x.used, Math.round(x.burn)])).toEqual([[20, 1000], [6, 50]]);
    expect(r.rows[1]!.left).toBeCloseTo(17.2, 9);
    expect(r.answer).toBe('99.9% over 30 days allows 43.2 minutes of full failure. 26 are used and 17.2 (39.81%) are left.');
    expect(r.goneAt).toBeNull();
    expect(r.sli).toBeCloseTo(100 - 2600 / 43200, 9);
    // Burn 1000: 14.4/1000 of an hour. Burn 50: 14.4/50 of an hour, and 6/50 of six hours.
    expect(r.rows[0]!.alerts[0]).toBeCloseTo(0.864, 9);
    expect(r.rows[1]!.alerts[0]).toBeCloseTo(17.28, 9);
    expect(r.rows[1]!.alerts[1]).toBeCloseTo(43.2, 9);
    expect(r.rows[1]!.alerts[2]).toBeCloseTo(86.4, 9);
  });

  it('a missed goal, and an incident that uses exactly everything', () => {
    const r = run('99.9', '30', '5 40 100; 12 720 1');
    // 3.2 minutes left; 1% of the requests fail, so they last 320 minutes.
    expect(r.goneAt).toBeCloseTo(11 + 320 / 1440, 9);
    expect(r.answer).toBe('99.9% over 30 days allows 43.2 minutes of full failure. 47.2 are used, so the goal is missed. The budget was gone on day 12.');
    const all = run('99', '10', '2 144 100');
    expect(all.left).toBeCloseTo(0, 9);
    expect(all.goneAt).toBeCloseTo(1.1, 9);
    expect(all.answer).toContain('144 are used and 0 (0%) are left.');
    // Burn rate 1 for the whole window uses exactly the budget.
    expect(run('99.5', '7', '1 10080 0.5').rows[0]!).toMatchObject({ burn: 1 });
    expect(run('99.5', '7', '1 10080 0.5').left).toBeCloseTo(0, 9);
  });

  it('agrees with a minute-by-minute count, also for the alerts', () => {
    let seed = 4;
    const rnd = (k: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * k);
    for (let t = 0; t < 60; t++) {
      const slo = [99, 99.5, 99.9][rnd(3)]!;
      const window = 7 + rnd(24);
      const days = [...new Set([1 + rnd(window - 1), 1 + rnd(window - 1)])];
      const inc = days.map((d) => ({ start: d - 1, minutes: 1 + rnd(1000), percent: 1 + rnd(100) })).sort((a, b) => a.start - b.start);
      const r = solveBudget({ slo, window, incidents: inc });
      const bad = new Float64Array(window * 1440);
      for (const i of inc) for (let m = 0; m < i.minutes; m++) bad[i.start * 1440 + m]! += i.percent / 100;
      const sum = bad.reduce((a, b) => a + b, 0);
      expect(r.used).toBeCloseTo(sum, 6);
      expect(r.sli).toBeCloseTo(100 * (1 - sum / bad.length), 9);
      expect(r.left < -1e-9).toBe(sum > (1 - slo / 100) * bad.length + 1e-9);
      // First incident alone: slide each alert window over the minutes.
      const one = r.rows[0]!;
      [[1, 0.02], [6, 0.05], [72, 0.1]].forEach(([h, share], k) => {
        const w = h! * 60;
        let acc = 0;
        let hit: number | null = null;
        for (let m = 0; m < one.incident.minutes && hit === null; m++) {
          acc += one.incident.percent / 100 - (m >= w ? one.incident.percent / 100 : 0);
          if (acc >= share! * r.budget - 1e-7) hit = m + 1;
        }
        if (hit === null) expect(one.alerts[k]).toBeNull();
        else expect(Math.ceil(one.alerts[k]! - 1e-6)).toBe(hit);
      });
    }
  });

  it('clear mistakes', () => {
    const e = (a = '99.9', b = '30', c = '1 5 100') => parseBudget(a, b, c).error;
    expect(e('100')).toBe('The goal must be 50 to 99.999%. A goal of 100% leaves no budget at all.');
    expect(e('99', '0')).toBe('The window must be 1 to 90 days.');
    expect(e('99', '30', '')).toBe('Type one incident per line: day, minutes and failing percent, such as 3 20 100.');
    expect(e('99', '30', '1 1 1\n'.repeat(9))).toBe('Use at most 8 incidents.');
    expect(e('99', '30', '3 20')).toBe('"3 20" is not an incident. Write day, minutes and failing percent, such as 3 20 100.');
    expect(e('99', '30', '31 5 1')).toBe('"31 5 1": the day must be 1 to 30.');
    expect(e('99', '30', '3 0 1')).toBe('"3 0 1": an incident lasts more than 0 minutes.');
    expect(e('99', '30', '3 1 101')).toBe('"3 1 101": the failing share must be more than 0 and at most 100%.');
    expect(e('99', '30', '30 1441 1')).toBe('"30 1441 1" goes on after the end of the 30 days.');
    expect(e('99', '30', '4 5 1\n3 1500 1')).toBe('The incidents of day 3 and day 4 overlap. Join them or move one.');
    expect(parseBudget('99,9%', '30', '3.5 20 100%').values).toEqual({ slo: 99.9, window: 30, incidents: [{ start: 2.5, minutes: 20, percent: 100 }] });
  });
});
