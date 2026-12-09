import { describe, expect, it } from 'vitest';
import { foldIcsLine, icsEscape, tasksToIcs, type IcsTask } from '../src/ics';

const now = new Date('2026-12-10T02:30:00Z');
const task = (extra: Partial<IcsTask>): IcsTask => ({ id: 't1', title: 'DBMS assignment', due: '2026-12-12', dueTime: null, estMinutes: 45, done: false, ...extra });

describe('calendar export', () => {
  it('escapes text and folds long lines at 75 bytes without splitting characters', () => {
    expect(icsEscape('a,b;c\\d\ne')).toBe('a\\,b\\;c\\\\d\\ne');
    const long = `SUMMARY:${'é'.repeat(60)}`;
    const folded = foldIcsLine(long).split('\r\n');
    expect(folded.length).toBeGreaterThan(1);
    const utf8Bytes = (s: string) => [...s].reduce((n, ch) => n + (ch.codePointAt(0)! < 0x80 ? 1 : ch.codePointAt(0)! < 0x800 ? 2 : ch.codePointAt(0)! < 0x10000 ? 3 : 4), 0);
    for (const l of folded) expect(utf8Bytes(l)).toBeLessThanOrEqual(75);
    expect(folded.map((l, i) => (i ? l.slice(1) : l)).join('')).toBe(long);
  });

  it('writes timed and all-day events, skipping done and undated tasks', () => {
    const { ics, count } = tasksToIcs(
      [task({ id: 'a', dueTime: '17:30' }), task({ id: 'b', title: 'OS midsem', kind: 'exam' }), task({ id: 'c', done: true }), task({ id: 'd', due: null })],
      now,
    );
    expect(count).toBe(2);
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('UID:a@learnivo.app\r\nDTSTAMP:20261210T023000Z\r\nDTSTART:20261212T173000\r\nDURATION:PT45M');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261212\r\nDTEND;VALUE=DATE:20261213');
    expect(ics).toContain('SUMMARY:Exam: OS midsem');
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
  });

  it('adds repeat rules, and a repeating copy keeps the first task’s id', () => {
    const { ics } = tasksToIcs(
      [
        task({ id: 'first', done: true, repeat: 'weekdays' }),
        task({ id: 'second', repeat: 'weekdays', repeatFrom: 'first', due: '2026-12-31' }),
        task({ id: 'm', repeat: 'monthly', repeatAnchor: 31 }),
        task({ id: 'm15', repeat: 'monthly', repeatAnchor: 15 }),
      ],
      now,
    );
    expect(ics).toContain('UID:first@learnivo.app');
    expect(ics).not.toContain('UID:second@');
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR');
    expect(ics).toContain('RRULE:FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1');
    expect(ics).toContain('RRULE:FREQ=MONTHLY;BYMONTHDAY=15');
  });

  it('never repeats a UID when two copies of one repeating task are open', () => {
    const { ics, count } = tasksToIcs(
      [
        task({ id: 'second', repeat: 'weekly', repeatFrom: 'first', due: '2026-12-19' }),
        task({ id: 'first', repeat: 'weekly', due: '2026-12-12' }),
      ],
      now,
    );
    expect(count).toBe(1);
    expect(ics.match(/UID:first@/g)).toHaveLength(1);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261212');
  });

  it('crosses the year boundary for an all-day event on 31 December', () => {
    expect(tasksToIcs([task({ due: '2026-12-31' })], now).ics).toContain('DTEND;VALUE=DATE:20270101');
  });
});
