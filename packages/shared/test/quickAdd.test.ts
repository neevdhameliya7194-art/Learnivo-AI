import { describe, expect, it } from 'vitest';
import { parseQuickTask } from '../src/quickAdd';

const TODAY = '2026-12-10'; // Thursday
const p = (s: string) => parseQuickTask(s, TODAY);

describe('parseQuickTask', () => {
  it('leaves a plain title alone', () => {
    expect(p('Read chapter 5 of Galvin')).toMatchObject({ title: 'Read chapter 5 of Galvin', due: null, dueTime: null, repeat: null, priority: null, estMinutes: null, kind: 'task', recognised: [] });
  });

  it('reads relative days and weekdays', () => {
    expect(p('Lab record today').due).toBe('2026-12-10');
    expect(p('Lab record tomorrow').due).toBe('2026-12-11');
    expect(p('Lab record tmrw').due).toBe('2026-12-11');
    expect(p('Lab record in 3 days').due).toBe('2026-12-13');
    expect(p('Lab record in 2 weeks').due).toBe('2026-12-24');
    expect(p('Lab record fri').due).toBe('2026-12-11');
    expect(p('Lab record on Monday').due).toBe('2026-12-14');
    expect(p('Lab record thursday').due).toBe('2026-12-10'); // today counts
    expect(p('Lab record next thu').due).toBe('2026-12-17');
    expect(p('Lab record fri').title).toBe('Lab record');
  });

  it('reads calendar dates, day first, rolling into next year when passed', () => {
    expect(p('Submit report 15 dec').due).toBe('2026-12-15');
    expect(p('Submit report Dec 15th').due).toBe('2026-12-15');
    expect(p('Submit report 5 jan').due).toBe('2027-01-05');
    expect(p('Submit report 12/1').due).toBe('2027-01-12');
    expect(p('Submit report 2026-12-31').due).toBe('2026-12-31');
    expect(p('Submit report by 20 Dec').title).toBe('Submit report');
    expect(p('Submit report 31/2').due).toBeNull(); // no 31 Feb in either year
  });

  it('reads times, and a time alone means today', () => {
    expect(p('Call mentor 5pm')).toMatchObject({ dueTime: '17:00', due: TODAY, title: 'Call mentor' });
    expect(p('Call mentor at 5:30 pm tomorrow')).toMatchObject({ dueTime: '17:30', due: '2026-12-11', title: 'Call mentor' });
    expect(p('Call mentor 12am').dueTime).toBe('00:00');
    expect(p('Call mentor 12pm').dueTime).toBe('12:00');
    expect(p('Call mentor 17:45').dueTime).toBe('17:45');
    expect(p('Call mentor at 4').dueTime).toBe('16:00');
    expect(p('Call mentor at 9').dueTime).toBe('09:00');
  });

  it('reads repeats, priority, length and kind', () => {
    expect(p('DSA practice daily 30m')).toMatchObject({ repeat: 'daily', due: TODAY, estMinutes: 30, title: 'DSA practice' });
    expect(p('Lab record every mon 2pm')).toMatchObject({ repeat: 'weekly', due: '2026-12-14', dueTime: '14:00', title: 'Lab record' });
    expect(p('Gym weekdays').repeat).toBe('weekdays');
    expect(p('Fee reminder monthly 15 dec')).toMatchObject({ repeat: 'monthly', due: '2026-12-15' });
    expect(p('Viva prep !high 1.5h')).toMatchObject({ priority: 3, estMinutes: 90, kind: 'exam', title: 'Viva prep' });
    expect(p('Revise joins !low').kind).toBe('revision');
    expect(p('Long one 20h').estMinutes).toBe(600);
  });

  it('lists what it understood, for the preview', () => {
    expect(p('DBMS assignment fri 5pm weekly !high').recognised).toEqual(['Tomorrow', '17:00', 'Every week', 'High priority']);
    expect(p('Thing 15 dec').recognised).toEqual(['Tue 15 Dec']);
  });

  it('does not take numbers that are part of the title', () => {
    expect(p('Unit 3 notes')).toMatchObject({ title: 'Unit 3 notes', estMinutes: null, dueTime: null });
    expect(p('Chapter 12 exercises').title).toBe('Chapter 12 exercises');
  });
});

describe('parseQuickTask kinds', () => {
  it('does not treat "test cases" as an exam', () => {
    expect(parseQuickTask('Write test cases for the stack', TODAY).kind).toBe('task');
    expect(parseQuickTask('Midsem OS', TODAY).kind).toBe('exam');
  });
});
