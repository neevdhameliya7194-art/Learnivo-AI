import { describe, expect, it } from 'vitest';
import { attendanceDelta, checkSlot, durationLabel, minutesOfDay, parseClassTime, clockField, dayOfDateKey, describeNext, findClash, classTime, nextClass, parseClock, slotsOn, trimMarks, weekSummary, type ClassMark, type Slot } from '../src/timetable';

const slot = (id: string, day: number, start: string, end: string, subject = 'OS'): Slot => ({ id, day, start: parseClock(start)!, end: parseClock(end)!, subject, kind: 'lecture' });

describe('clock times', () => {
  it('reads the ways students type a time', () => {
    expect(parseClock('9:30')).toBe(570);
    expect(parseClock('09.30')).toBe(570);
    expect(parseClock('0930')).toBe(570);
    expect(parseClock('9')).toBe(540);
    expect(parseClock('9 am')).toBe(540);
    expect(parseClock('2:15 PM')).toBe(855);
    expect(parseClock('2.15pm')).toBe(855);
    expect(parseClock('12 am')).toBe(0);
    expect(parseClock('12:30 p.m.')).toBe(750);
    expect(parseClock('14:30')).toBe(870);
    expect(parseClock('23:59')).toBe(1439);
  });
  it('refuses what is not a time', () => {
    for (const t of ['', 'noon', '25:00', '9:75', '13 pm', '0 am', '9:3', '-1', '9:30:00', '1e3']) expect(parseClock(t)).toBeNull();
  });
  it('writes times back in 12-hour and field form', () => {
    expect(classTime(0)).toBe('12:00 am');
    expect(classTime(570)).toBe('9:30 am');
    expect(classTime(720)).toBe('12:00 pm');
    expect(classTime(855)).toBe('2:15 pm');
    expect(clockField(570)).toBe('09:30');
    expect(clockField(855)).toBe('14:15');
    for (const m of [0, 61, 570, 719, 720, 1439]) expect(parseClock(classTime(m))).toBe(m);
  });
});

describe('checking a class', () => {
  const ok = { day: 0, start: 540, end: 590, subject: 'DBMS' };
  it('accepts a normal class', () => expect(checkSlot(ok)).toBeNull());
  it('explains each problem in plain words', () => {
    expect(checkSlot({ ...ok, subject: '  ' })).toMatch(/subject/);
    expect(checkSlot({ ...ok, subject: 'x'.repeat(61) })).toMatch(/60 characters/);
    expect(checkSlot({ ...ok, room: 'r'.repeat(31) })).toMatch(/30 characters/);
    expect(checkSlot({ ...ok, day: 7 })).toMatch(/day/);
    expect(checkSlot({ ...ok, start: null })).toMatch(/start time/);
    expect(checkSlot({ ...ok, end: null })).toMatch(/end time/);
    expect(checkSlot({ ...ok, start: 600, end: 540 })).toMatch(/end after it starts/);
    expect(checkSlot({ ...ok, end: 545 })).toMatch(/at least 10 minutes/);
    expect(checkSlot({ ...ok, start: 0, end: 700 })).toMatch(/at most 10 hours/);
  });
});

describe('the week', () => {
  const week = [slot('a', 0, '9:00', '9:50', 'OS'), slot('b', 0, '11:00', '11:50', 'DBMS'), slot('c', 2, '14:00', '16:00', 'OS'), slot('d', 4, '9:00', '9:50', 'Maths')];

  it('lists a day in time order', () => {
    expect(slotsOn([week[1]!, week[0]!], 0).map((s) => s.id)).toEqual(['a', 'b']);
    expect(slotsOn(week, 1)).toEqual([]);
  });

  it('finds overlapping classes but not back-to-back ones', () => {
    expect(findClash(week, { day: 0, start: 570, end: 620 })?.id).toBe('a');
    expect(findClash(week, { day: 0, start: 590, end: 660 })).toBeNull();
    expect(findClash(week, { day: 1, start: 540, end: 590 })).toBeNull();
    expect(findClash(week, { day: 0, start: 540, end: 590 }, 'a')).toBeNull();
  });

  it('knows the day of the week of a date in any time zone', () => {
    expect(dayOfDateKey('2026-12-07')).toBe(0); // a Monday
    expect(dayOfDateKey('2026-12-09')).toBe(2);
    expect(dayOfDateKey('2026-12-13')).toBe(6);
    expect(dayOfDateKey('2024-02-29')).toBe(3); // leap day, a Thursday
  });

  it('finds the class going on now, later today, on a later day, and next week', () => {
    let n = nextClass(week, 0, 545)!;
    expect([n.slot.id, n.ongoing, n.minutesUntil, n.daysAhead]).toEqual(['a', true, 0, 0]);
    expect(describeNext(n, 0)).toBe('now, until 9:50 am');
    n = nextClass(week, 0, 600)!;
    expect([n.slot.id, n.ongoing, n.minutesUntil]).toEqual(['b', false, 60]);
    expect(describeNext(n, 0)).toBe('today at 11:00 am');
    n = nextClass(week, 0, 720)!; // Monday after the last class
    expect([n.slot.id, n.daysAhead, n.minutesUntil]).toEqual(['c', 2, 2 * 1440 + 840 - 720]);
    expect(describeNext(n, 0)).toBe('on Wednesday at 2:00 pm');
    n = nextClass(week, 3, 600)!;
    expect(describeNext(n, 3)).toBe('tomorrow at 9:00 am');
    n = nextClass(week, 4, 600)!; // Friday after its only class: wraps to Monday
    expect([n.slot.id, n.daysAhead]).toEqual(['a', 3]);
    expect(describeNext(n, 4)).toBe('on Monday at 9:00 am');
    const single = [slot('x', 1, '9:00', '10:00')];
    n = nextClass(single, 1, 700)!; // the only class is the same weekday, next week
    expect([n.slot.id, n.daysAhead, n.minutesUntil]).toEqual(['x', 7, 7 * 1440 + 540 - 700]);
    expect(nextClass([], 0, 0)).toBeNull();
  });

  it('adds up the week by subject', () => {
    const s = weekSummary(week);
    expect([s.classes, s.minutes, s.days]).toEqual([4, 50 + 50 + 120 + 50, 3]);
    expect(s.bySubject).toEqual([
      { subject: 'OS', classes: 2, minutes: 170 },
      { subject: 'DBMS', classes: 1, minutes: 50 },
      { subject: 'Maths', classes: 1, minutes: 50 },
    ]);
    expect(weekSummary([])).toEqual({ classes: 0, minutes: 0, days: 0, bySubject: [] });
  });
});

describe('attendance from the timetable', () => {
  it('counts each change of a mark exactly once', () => {
    expect(attendanceDelta(null, 'present')).toEqual({ attended: 1, total: 1 });
    expect(attendanceDelta(null, 'absent')).toEqual({ attended: 0, total: 1 });
    expect(attendanceDelta(null, 'cancelled')).toEqual({ attended: 0, total: 0 });
    expect(attendanceDelta('present', 'absent')).toEqual({ attended: -1, total: 0 });
    expect(attendanceDelta('absent', 'present')).toEqual({ attended: 1, total: 0 });
    expect(attendanceDelta('present', null)).toEqual({ attended: -1, total: -1 });
    expect(attendanceDelta('absent', 'cancelled')).toEqual({ attended: 0, total: -1 });
    expect(attendanceDelta('present', 'present')).toEqual({ attended: 0, total: 0 });
  });

  it('any path of changes ends at the same count as marking once', () => {
    const marks: (ClassMark | null)[] = ['present', 'absent', 'cancelled', null];
    for (const a of marks)
      for (const b of marks)
        for (const c of marks) {
          const steps = [attendanceDelta(null, a), attendanceDelta(a, b), attendanceDelta(b, c)];
          const total = steps.reduce((t, s) => ({ attended: t.attended + s.attended, total: t.total + s.total }), { attended: 0, total: 0 });
          expect(total).toEqual(attendanceDelta(null, c));
        }
  });

  it('keeps only the newest marks', () => {
    const marks: Record<string, ClassMark> = { '2026-01-05': 'present', '2026-01-12': 'absent', '2026-01-19': 'present' };
    expect(trimMarks(marks, 2)).toEqual({ '2026-01-12': 'absent', '2026-01-19': 'present' });
    expect(trimMarks(marks, 5)).toBe(marks);
  });
});

describe('class times', () => {
  it('takes an unmarked time from 1:00 to 6:59 as the afternoon', () => {
    expect(parseClassTime('1:00')).toBe(13 * 60);
    expect(parseClassTime('2.15')).toBe(14 * 60 + 15);
    expect(parseClassTime('6:59')).toBe(18 * 60 + 59);
    expect(parseClassTime('4')).toBe(16 * 60);
  });
  it('leaves morning, noon, 24-hour and marked times alone', () => {
    expect(parseClassTime('7:00')).toBe(7 * 60);
    expect(parseClassTime('9:30')).toBe(570);
    expect(parseClassTime('12:10')).toBe(730);
    expect(parseClassTime('14:15')).toBe(855);
    expect(parseClassTime('2:15 am')).toBe(135);
    expect(parseClassTime('2:15 a.m.')).toBe(135);
    expect(parseClassTime('2:15 PM')).toBe(855);
    expect(parseClassTime('01:30')).toBe(90);
    expect(parseClassTime('0:30')).toBe(30);
    expect(parseClassTime('lunch')).toBeNull();
  });
  it('reads the clock in the time zone of the student', () => {
    const instant = new Date(Date.UTC(2026, 11, 9, 4, 0)); // 04:00 UTC
    expect(minutesOfDay(instant, 'Asia/Kolkata')).toBe(9 * 60 + 30);
    expect(minutesOfDay(instant, 'UTC')).toBe(240);
    expect(minutesOfDay(instant, 'America/New_York')).toBe(23 * 60);
    expect(minutesOfDay(new Date(Date.UTC(2026, 11, 9, 18, 30)), 'Asia/Kolkata')).toBe(0); // midnight, not 24:00
  });
  it('writes a length in hours and minutes', () => {
    expect([durationLabel(50), durationLabel(60), durationLabel(90), durationLabel(120)]).toEqual(['50 min', '1 h', '1 h 30 min', '2 h']);
  });
});
