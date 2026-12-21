import { describe, expect, it } from 'vitest';
import { buildProgressReport, REPORT_PRIVACY_LINE, reportDate, reportHtml, reportMinutes, reportText, type ReportInput } from '../src/progressReport';
import type { EvidenceEvent } from '../src/mastery';

const IST = 'Asia/Kolkata';
// 17 Dec 2026, 10:00 in India.
const now = new Date('2026-12-17T04:30:00Z');

const ev = (topicKey: string, correct: boolean, at: string, i: number): EvidenceEvent => ({ id: `${topicKey}-${at}-${i}`, topicKey, correct, source: 'quiz', at });

function base(over: Partial<ReportInput> = {}): ReportInput {
  return {
    now,
    timeZone: IST,
    days: 7,
    studentName: 'Asha',
    sessions: [],
    attempts: [],
    quizTitles: {},
    mocks: [],
    reviews: [],
    evidence: [],
    streak: { current: 0, best: 0 },
    tasks: [],
    ...over,
  };
}

describe('report period and time zone', () => {
  it('covers the last 7 local days, today included', () => {
    const r = buildProgressReport(base());
    expect(r.from).toBe('2026-12-11');
    expect(r.to).toBe('2026-12-17');
    expect(buildProgressReport(base({ days: 30 })).from).toBe('2026-11-18');
  });

  it('uses the student time zone for the day of each record', () => {
    // 19:00 UTC on 10 Dec is 00:30 on 11 Dec in India: inside the 7-day window.
    const attempts = [
      { quizId: 'q1', percent: 80, correct: 8, total: 10, at: '2026-12-10T19:00:00Z' },
      { quizId: 'q1', percent: 50, correct: 5, total: 10, at: '2026-12-10T18:00:00Z' }, // 23:30 on 10 Dec in India: outside
    ];
    const r = buildProgressReport(base({ attempts, quizTitles: { q1: 'OS basics' } }));
    expect(r.quizzes.count).toBe(1);
    expect(r.quizzes.items[0]).toMatchObject({ title: 'OS basics', percent: 80, day: '2026-12-11' });
    // In London the same instant is still 10 Dec: outside.
    expect(buildProgressReport(base({ attempts, timeZone: 'Europe/London' })).quizzes.count).toBe(0);
  });
});

describe('study time, quizzes, mocks and cards', () => {
  it('adds up sessions in the period only', () => {
    const sessions = [
      { minutes: 30, day: '2026-12-17' },
      { minutes: 45, day: '2026-12-15' },
      { minutes: 25, day: '2026-12-15' },
      { minutes: 60, day: '2026-12-10' }, // before the period
    ];
    const r = buildProgressReport(base({ sessions }));
    expect(r.studyMinutes).toBe(100);
    expect(r.sessions).toBe(3);
    expect(r.activeDays).toBe(2);
    expect(r.hasActivity).toBe(true);
  });

  it('lists quiz scores newest first with the average, and labels deleted quizzes', () => {
    const attempts = [
      { quizId: 'a', percent: 60, correct: 6, total: 10, at: '2026-12-12T05:00:00Z' },
      { quizId: 'gone', percent: 91, correct: 10, total: 11, at: '2026-12-16T05:00:00Z' },
    ];
    const r = buildProgressReport(base({ attempts, quizTitles: { a: 'DBMS' } }));
    expect(r.quizzes.average).toBe(76);
    expect(r.quizzes.items.map((q) => q.title)).toEqual(['Quiz', 'DBMS']);
  });

  it('counts only submitted mocks with a result', () => {
    const mocks = [
      { title: 'JEE mock 1', status: 'submitted' as const, submittedAt: '2026-12-16T10:00:00Z', result: { percent: 54, correct: 40, wrong: 20, skipped: 15 } },
      { title: 'Running', status: 'active' as const, submittedAt: null, result: null },
      { title: 'Old', status: 'submitted' as const, submittedAt: '2026-11-01T10:00:00Z', result: { percent: 70, correct: 7, wrong: 3, skipped: 0 } },
    ];
    const r = buildProgressReport(base({ mocks }));
    expect(r.mocks.count).toBe(1);
    expect(r.mocks.items[0]).toMatchObject({ title: 'JEE mock 1', percent: 54 });
  });

  it('shows recall only after 10 reviews', () => {
    const few = Array.from({ length: 9 }, (_, i) => ({ rating: 'good' as const, at: `2026-12-16T0${i}:00:00Z` }));
    expect(buildProgressReport(base({ reviews: few })).recallPercent).toBeNull();
    const many = [...few, { rating: 'again' as const, at: '2026-12-16T09:30:00Z' }];
    const r = buildProgressReport(base({ reviews: many }));
    expect(r.cardsReviewed).toBe(10);
    expect(r.recallPercent).toBe(90);
  });
});

describe('topics', () => {
  it('never reports a topic without enough answers as low mastery', () => {
    const evidence = [ev('os/paging', false, '2026-12-16T05:00:00Z', 1), ev('os/paging', false, '2026-12-16T05:01:00Z', 2)];
    const r = buildProgressReport(base({ evidence }));
    expect(r.needsWork).toEqual([]);
    expect(r.notEnoughData).toEqual([{ name: 'os/paging', answers: 2 }]);
    expect(reportText(r)).toMatch(/not enough answers yet/i);
  });

  it('separates improving and weak topics, comparing with the start of the period', () => {
    const evidence: EvidenceEvent[] = [];
    // DBMS: weak before the period, strong in it.
    for (let i = 0; i < 4; i++) evidence.push(ev('dbms', false, `2026-12-0${i + 1}T05:00:00Z`, i));
    for (let i = 0; i < 8; i++) evidence.push(ev('dbms', true, `2026-12-1${i % 6 + 2}T05:00:00Z`, i + 10));
    // Networks: first measured in the period.
    for (let i = 0; i < 4; i++) evidence.push(ev('cn', true, `2026-12-15T0${i}:00:00Z`, i));
    // Maths: measured and weak.
    for (let i = 0; i < 4; i++) evidence.push(ev('maths', i === 0, `2026-12-14T0${i}:00:00Z`, i));
    const r = buildProgressReport(base({ evidence, topicLabel: (k) => k.toUpperCase() }));
    expect(r.improving.map((t) => t.name).sort()).toEqual(['CN', 'DBMS']);
    const dbms = r.improving.find((t) => t.name === 'DBMS')!;
    expect(dbms.before).not.toBeNull();
    expect(dbms.now).toBeGreaterThan(dbms.before!);
    expect(r.improving.find((t) => t.name === 'CN')!.before).toBeNull();
    expect(r.needsWork.map((t) => t.name)).toEqual(['MATHS']);
  });

  it('does not call a topic improving when it was not practised in the period', () => {
    const evidence = Array.from({ length: 5 }, (_, i) => ev('dsa', true, `2026-12-0${i + 1}T05:00:00Z`, i));
    const r = buildProgressReport(base({ evidence }));
    expect(r.improving).toEqual([]);
    expect(r.notEnoughData).toEqual([]);
  });
});

describe('deadlines', () => {
  it('lists open tasks due from today for the next 14 days, soonest first', () => {
    const tasks = [
      { title: 'Lab record', due: '2026-12-20', dueTime: '09:00', done: false, kind: 'task' as const },
      { title: 'DBMS exam', due: '2026-12-18', done: false, kind: 'exam' as const },
      { title: 'Done already', due: '2026-12-19', done: true, kind: 'task' as const },
      { title: 'Overdue', due: '2026-12-16', done: false, kind: 'task' as const },
      { title: 'Far away', due: '2027-01-05', done: false, kind: 'task' as const },
      { title: 'No date', due: null, done: false, kind: 'task' as const },
    ];
    const r = buildProgressReport(base({ tasks }));
    expect(r.deadlines.map((d) => d.title)).toEqual(['DBMS exam', 'Lab record']);
    expect(reportText(r)).toContain('20 Dec 09:00: Lab record (Task)');
  });
});

describe('text and printable page', () => {
  it('formats dates and minutes the same on every device', () => {
    expect(reportDate('2026-12-07')).toBe('7 Dec 2026');
    expect(reportDate('2026-01-31', false)).toBe('31 Jan');
    expect(reportMinutes(45)).toBe('45 min');
    expect(reportMinutes(120)).toBe('2 h');
    expect(reportMinutes(200)).toBe('3 h 20 min');
  });

  it('includes the period, the privacy line and honest empty states', () => {
    const text = reportText(buildProgressReport(base()));
    expect(text).toContain('Learnivo progress report for Asha');
    expect(text).toContain('Last 7 days: 11 Dec 2026 to 17 Dec 2026 (Asia/Kolkata)');
    expect(text).toContain('No study sessions recorded in this period.');
    expect(text).toContain(REPORT_PRIVACY_LINE);
    expect(REPORT_PRIVACY_LINE).toBe('This report stays on your device until you share it.');
  });

  it('escapes everything in the printable page', () => {
    const r = buildProgressReport(base({ studentName: '<script>x</script>', tasks: [{ title: 'Quiz "A" & <b>', due: '2026-12-18', done: false, kind: 'task' }] }));
    const html = reportHtml(r);
    expect(html).not.toContain('<script>');
    expect(html).toContain('&lt;script&gt;');
    expect(html).toContain('Quiz &quot;A&quot; &amp; &lt;b&gt;');
    expect(html.startsWith('<!DOCTYPE html>')).toBe(true);
  });
});
