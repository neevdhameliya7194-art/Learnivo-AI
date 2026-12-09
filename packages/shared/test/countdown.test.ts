import { describe, expect, it } from 'vitest';
import { countdownLabel, examCountdown, type CountdownSource } from '../src/countdown';

const TODAY = '2026-12-10';
const src = (id: string, title: string, date: string, kind: 'plan' | 'task' = 'task'): CountdownSource => ({ id, title, date, kind });

describe('examCountdown', () => {
  it('lists upcoming exams soonest first, including today, within 60 days', () => {
    const out = examCountdown([src('a', 'DBMS midsem', '2026-12-20'), src('b', 'OS viva', '2026-12-10'), src('c', 'Past exam', '2026-12-09'), src('d', 'Far exam', '2027-02-09'), src('e', 'Edge', '2027-02-08')], TODAY);
    expect(out.map((x) => [x.id, x.daysLeft])).toEqual([['b', 0], ['a', 10], ['e', 60]]);
  });

  it('folds a task into the plan with the same title and date', () => {
    const out = examCountdown([src('t', 'CN endsem', '2026-12-15', 'task'), src('p', 'cn endsem ', '2026-12-15', 'plan')], TODAY);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({ id: 'p', kind: 'plan' });
  });

  it('respects the limit and skips invalid dates', () => {
    const many = Array.from({ length: 6 }, (_, i) => src(String(i), `Exam ${i}`, `2026-12-${String(11 + i)}`));
    expect(examCountdown(many, TODAY, 2).map((x) => x.id)).toEqual(['0', '1']);
    expect(examCountdown([src('x', 'Bad', '2026-02-30')], TODAY)).toEqual([]);
  });
});

describe('countdownLabel', () => {
  it('reads naturally', () => {
    expect([0, 1, 5, 13, 14, 15, 21, 60].map(countdownLabel)).toEqual(['Today', 'Tomorrow', 'In 5 days', 'In 13 days', 'In 2 weeks', 'In 2 weeks 1 day', 'In 3 weeks', 'In 8 weeks 4 days']);
  });
});
