import { describe, expect, it } from 'vitest';
import { doraMedian, parseDora, solveDora } from '../src/dorametrics';

const run = (d: string, t: string) => {
  const p = parseDora(d, t);
  if (!p.values) throw new Error(p.error);
  return solveDora(p.values);
};

describe('DORA metrics', () => {
  it('eight deployments in four weeks', () => {
    const r = run('28', '2:20 5:30!4 9:12 12:48 16:26!10 19:18 23:90!1 26:22');
    expect(r.perWeek).toBe(2);
    expect(r.medianLead).toBe(24);
    expect(r.meanLead).toBe(33.25);
    expect(r.failureRate).toBe(0.375);
    expect(r.medianRestore).toBe(4);
    expect(r.meanRestore).toBe(5);
    expect(r.longestGap).toBe(4);
    expect(r.answer).toBe('2 deployments a week, median lead time 24 h, change failure rate 37.5%, median time to restore 4 h.');
    expect(r.steps[1]).toBe('Lead times in order: 12, 18, 20, 22, 26, 30, 48, 90. The median is 24 h.');
  });

  it('no failures, one deployment, any order, a failure fixed at once', () => {
    const r = run('7', '3:5');
    expect(r.longestGap).toBeNull();
    expect(r.medianRestore).toBeNull();
    expect(r.answer).toBe('1 deployment a week, median lead time 5 h, change failure rate 0%, nothing to restore.');
    expect(run('10', '9:1 2:3').input.deploys.map((d) => d.day)).toEqual([2, 9]);
    expect(run('10', '9:1!0').failureRate).toBe(1);
  });

  it('the median splits the list in half, 300 random lists', () => {
    let seed = 8;
    const rnd = (n: number) => Math.floor(((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648) * n);
    for (let k = 0; k < 300; k++) {
      const xs = Array.from({ length: 1 + rnd(12) }, () => rnd(30));
      const m = doraMedian(xs);
      expect(xs.filter((x) => x < m).length).toBeLessThanOrEqual(xs.length / 2);
      expect(xs.filter((x) => x > m).length).toBeLessThanOrEqual(xs.length / 2);
    }
  });

  it('clear mistakes', () => {
    const e = (d: string, t: string) => parseDora(d, t).error;
    for (const d of ['0', '91', '']) expect(e(d, '1:1')).toBe('The period is a whole number of days from 1 to 90.');
    expect(e('7', '')).toBe('Type each deployment as day:lead hours, such as 3:20. Add !hours if it failed, such as 5:8!2.');
    expect(e('7', '1:1 '.repeat(21))).toBe('Use at most 20 deployments.');
    expect(e('7', '3-20')).toBe('"3-20" should look like 3:20, or 5:8!2 for one that failed.');
    expect(e('7', '8:1')).toBe('Day 8 is outside the period of 7 days.');
    expect(e('7', '1:1000')).toBe('Hours go up to 999.');
    expect(e('7', '1:1!1000')).toBe('Hours go up to 999.');
  });
});
