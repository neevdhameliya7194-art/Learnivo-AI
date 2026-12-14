import { describe, expect, it } from 'vitest';
import { parseBurndown, solveBurndown } from '../src/burndown';

const run = (...a: Parameters<typeof parseBurndown>) => {
  const p = parseBurndown(...a);
  if (!p.values) throw new Error(p.error);
  return solveBurndown(p.values);
};

describe('Sprint burndown', () => {
  it('40 points over 10 days, 4 days in and ahead', () => {
    const r = run('40', '10', '36 31 27 22');
    expect(r.rows.map((x) => x.ideal)).toEqual([36, 32, 28, 24]);
    expect(r.rows.map((x) => x.burned)).toEqual([4, 5, 4, 5]);
    expect(r.rate).toBe(4.5);
    expect(r.finishDay).toBeCloseTo(4 + 22 / 4.5, 12);
    expect(r.needed).toBeCloseTo(22 / 6, 12);
    expect(r.status).toBe('ahead');
    expect(r.answer).toBe('Day 4 of 10: 22 points left against 24 ideal, 2 ahead; on pace to finish on day 8.889.');
    expect(r.lines[0]).toBe('Ideal burn = 40 points ÷ 10 days = 4 points a day; ideal left after day 4 = 24');
  });

  it('behind, with scope added, and a projection past the end', () => {
    const r = run('30', '6', '28 29 25');
    expect(r.rises).toEqual([2]);
    expect(r.status).toBe('behind');
    expect(r.rate).toBeCloseTo(5 / 3, 12);
    expect(r.finishDay).toBeCloseTo(3 + 25 / (5 / 3), 12);
    expect(r.lines[3]).toBe('At that rate the last points go on day 18 (25 ÷ 1.667 = 15 more days), after the sprint ends on day 6');
    expect(r.lines[5]).toBe('Work left went up on day 2: scope was added or tasks re-estimated, which the ideal line does not show');
  });

  it('done early, no burn yet, sprint over', () => {
    expect(run('20', '5', '12 5 0').answer).toBe('Done on day 3 of 5.');
    const none = run('20', '5', '20');
    expect(none.finishDay).toBeNull();
    expect(none.answer).toBe('Day 1 of 5: 20 points left against 16 ideal, 4 behind; no burn yet.');
    const over = run('20', '4', '15 11 8 3');
    expect(over.needed).toBeNull();
    expect(over.answer).toBe('The sprint ended with 3 of 20 points not done.');
  });

  it('on the ideal line exactly is on track, and the rate times days left closes the gap', () => {
    const r = run('50', '10', '45 40 35');
    expect(r.status).toBe('on track');
    expect(r.finishDay).toBeCloseTo(10, 12);
    let seed = 2;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let t = 0; t < 100; t++) {
      const days = 5 + Math.floor(rnd() * 10);
      const pts = 20 + Math.floor(rnd() * 60);
      const k = 1 + Math.floor(rnd() * (days - 1));
      const left: number[] = [];
      let cur = pts;
      for (let i = 0; i < k; i++) left.push((cur = Math.max(1, cur - Math.floor(rnd() * 8))));
      const s = run(String(pts), String(days), left.join(' '));
      expect(s.needed! * (days - k)).toBeCloseTo(left[k - 1]!, 9);
      if (s.finishDay !== null) expect(s.rate * s.finishDay).toBeCloseTo(pts, 9);
    }
  });

  it('clear mistakes', () => {
    expect(parseBurndown('0', '10', '1').error).toBe('Type the committed story points (above 0, up to 10000).');
    expect(parseBurndown('40', '1', '1').error).toBe('The sprint must be a whole number of days from 2 to 30.');
    expect(parseBurndown('40', '10', '').error).toBe('Type the points left at the end of each day so far, such as 36 30 27.');
    expect(parseBurndown('40', '3', '30 20 10 0').error).toBe('There are 4 daily values but the sprint has only 3 days.');
    expect(parseBurndown('40', '10', '30 x').error).toBe('Day 2: "x" is not a number of points left (0 or more).');
  });
});
