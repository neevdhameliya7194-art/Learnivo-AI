import { describe, expect, it } from 'vitest';
import { activityGrid, activityLevel } from '../src/activity';

const IST = 'Asia/Kolkata';
const at = (day: string, time = '10:00') => `${day}T${time}:00+05:30`;

describe('activityGrid', () => {
  it('builds Monday-first week columns ending with the week that contains today', () => {
    const g = activityGrid([], '2026-12-10', 12, IST); // a Thursday
    expect(g.weeks).toHaveLength(12);
    expect(g.weeks.every((w) => w.length === 7)).toBe(true);
    const last = g.weeks[11]!;
    expect(last[0]!.day).toBe('2026-12-07'); // Monday
    expect(last[3]!.day).toBe('2026-12-10');
    expect(last[3]!.future).toBe(false);
    expect(last[4]!.future).toBe(true);
    expect(g.weeks[0]![0]!.day).toBe('2026-09-21');
    expect(g.daysShown).toBe(11 * 7 + 4);
    expect(g).toMatchObject({ activeDays: 0, totalMinutes: 0, longestRun: 0 });
  });

  it('adds sessions per local day and grades them on fixed thresholds', () => {
    const sessions = [
      { at: at('2026-12-08'), minutes: 10 },
      { at: at('2026-12-08', '18:00'), minutes: 25 },
      { at: at('2026-12-09'), minutes: 90 },
      { at: at('2026-12-10'), minutes: 5 },
      { at: at('2026-12-11'), minutes: 40 }, // tomorrow: ignored
    ];
    const g = activityGrid(sessions, '2026-12-10', 12, IST);
    const week = g.weeks[11]!;
    expect(week.map((d) => d.minutes)).toEqual([0, 35, 90, 5, 0, 0, 0]);
    expect(week.map((d) => d.level)).toEqual([0, 3, 4, 1, 0, 0, 0]);
    expect(g).toMatchObject({ activeDays: 3, totalMinutes: 130, longestRun: 3 });
  });

  it('uses the student’s time zone for the day boundary', () => {
    // 20:00 UTC on 9 Dec is 01:30 on 10 Dec in India.
    const g = activityGrid([{ at: '2026-12-09T20:00:00Z', minutes: 20 }], '2026-12-10', 1, IST);
    expect(g.weeks[0]!.find((d) => d.minutes)!.day).toBe('2026-12-10');
  });

  it('finds the longest run across week boundaries and ignores days outside the grid', () => {
    const days = ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-03', '2026-01-01'];
    const g = activityGrid(days.map((d) => ({ at: at(d), minutes: 30 })), '2026-12-10', 12, IST);
    expect(g.longestRun).toBe(4);
    expect(g.activeDays).toBe(5);
  });

  it('skips empty or negative sessions', () => {
    const g = activityGrid([{ at: at('2026-12-10'), minutes: 0 }, { at: at('2026-12-10'), minutes: -5 }], '2026-12-10', 2, IST);
    expect(g.activeDays).toBe(0);
  });
});

describe('activityLevel', () => {
  it('is bounded and increases with minutes', () => {
    const levels = [0, 1, 14, 15, 29, 30, 59, 60, 600].map(activityLevel);
    expect(levels).toEqual([0, 1, 1, 2, 2, 3, 3, 4, 4]);
  });
});
