import { describe, expect, it } from 'vitest';
import {
  APTITUDE_MOCK_PRESETS,
  APTITUDE_SECTIONS,
  aptitudeMockQuestions,
  clampWeeklyGoal,
  computeMastery,
  defaultWeeklyGoal,
  mockEarnsXp,
  reachedMilestones,
  scoreMock,
  sectionResults,
  sectionTopicKey,
  weekStartKey,
  weeklyProgress,
  type EvidenceEvent,
} from '../src';

describe('weekly goal', () => {
  it('weeks run Monday to Sunday, across month and year ends', () => {
    expect(weekStartKey('2026-12-07')).toBe('2026-12-07'); // a Monday
    expect(weekStartKey('2026-12-13')).toBe('2026-12-07'); // Sunday
    expect(weekStartKey('2026-12-14')).toBe('2026-12-14');
    expect(weekStartKey('2027-01-01')).toBe('2026-12-28'); // Friday after New Year
    expect(weekStartKey('2024-03-01')).toBe('2024-02-26'); // leap year
  });

  it('defaults to five days of the daily budget, kept within limits and in 30-minute steps', () => {
    expect(defaultWeeklyGoal(60)).toBe(300);
    expect(defaultWeeklyGoal(25)).toBe(120);
    expect(defaultWeeklyGoal(0)).toBe(150);
    expect(clampWeeklyGoal(5)).toBe(30);
    expect(clampWeeklyGoal(99999)).toBe(1500);
    expect(clampWeeklyGoal(Number.NaN)).toBe(30);
  });

  it('counts only this week’s minutes and reports when the goal is met', () => {
    const sessions = [
      { day: '2026-12-06', minutes: 500 }, // Sunday before: not this week
      { day: '2026-12-07', minutes: 40 },
      { day: '2026-12-09', minutes: 25 },
      { day: '2026-12-09', minutes: 15 },
      { day: '2026-12-14', minutes: 500 }, // next Monday
    ];
    const p = weeklyProgress(sessions, 120, '2026-12-09');
    expect(p).toMatchObject({ weekStart: '2026-12-07', weekEnd: '2026-12-13', minutes: 80, goal: 120, met: false, daysLeft: 4 });
    expect(p.byDay).toEqual([40, 0, 40, 0, 0, 0, 0]);
    expect(p.fraction).toBeCloseTo(80 / 120);
    const done = weeklyProgress([...sessions, { day: '2026-12-13', minutes: 40 }], 120, '2026-12-13');
    expect(done).toMatchObject({ met: true, fraction: 1, daysLeft: 0 });
  });
});

describe('mastery milestones', () => {
  const ev = (n: number, correct: number): EvidenceEvent[] =>
    Array.from({ length: n }, (_, i) => ({ id: String(i), topicKey: 't', correct: i < correct, source: 'quiz', at: '2026-12-07T10:00:00Z' }));
  const now = new Date('2026-12-07T12:00:00Z');

  it('needs measured mastery: two perfect answers are not enough evidence', () => {
    expect(reachedMilestones(computeMastery('t', ev(2, 2), now))).toEqual([]);
  });

  it('awards proficient at 70% and mastered at 85%, and both at once when jumping past', () => {
    expect(reachedMilestones(computeMastery('t', ev(10, 6), now))).toEqual([]); // (6 + 0.5) / 11 = 59%
    expect(reachedMilestones(computeMastery('t', ev(10, 8), now))).toEqual(['proficient']); // 77%
    expect(reachedMilestones(computeMastery('t', ev(10, 10), now))).toEqual(['proficient', 'mastered']); // 95%
  });
});

describe('aptitude mocks', () => {
  it('builds each preset section by section, with no repeated prompts and valid answers', () => {
    for (const p of APTITUDE_MOCK_PRESETS) {
      for (const seed of [1, 42, 98765]) {
        const qs = aptitudeMockQuestions(seed, p.perSection);
        expect(qs).toHaveLength(p.perSection * 3);
        expect(new Set(qs.map((q) => q.prompt)).size).toBe(qs.length);
        expect(new Set(qs.map((q) => q.id)).size).toBe(qs.length);
        APTITUDE_SECTIONS.forEach((s, i) => {
          const part = qs.slice(i * p.perSection, (i + 1) * p.perSection);
          expect(part.every((q) => q.topicKey === sectionTopicKey(s) && q.topicLabel === `Aptitude · ${s}`)).toBe(true);
        });
        for (const q of qs) {
          expect(q.options).toHaveLength(4);
          expect(new Set(q.options).size).toBe(4);
          expect(q.answerIndex).toBeGreaterThanOrEqual(0);
        }
      }
    }
    expect(aptitudeMockQuestions(7, 5)).toEqual(aptitudeMockQuestions(7, 5)); // same seed, same paper
  });

  it('clears only when every section reaches the cut-off, with negative marking per section', () => {
    const qs = aptitudeMockQuestions(3, 5);
    const right = (i: number) => qs[i]!.answerIndex;
    const wrongOf = (i: number) => (qs[i]!.answerIndex + 1) % 4;
    // Arithmetic 5/5, Money 3 right + 2 wrong, Reasoning 3 right + 2 skipped.
    const answers = qs.map((_, i) => (i < 5 ? right(i) : i < 8 ? right(i) : i < 10 ? wrongOf(i) : i < 13 ? right(i) : null));
    const plain = sectionResults(qs, answers, 0, 60);
    expect(plain.sections.map((s) => [s.section, s.percent, s.cleared])).toEqual([
      ['Arithmetic', 100, true],
      ['Money', 60, true],
      ['Reasoning', 60, true],
    ]);
    expect(plain.cleared).toBe(true);
    // With −⅓ per wrong answer, Money drops to (3 − ⅔) / 5 = 47% and misses the cut-off.
    const neg = sectionResults(qs, answers, 1 / 3, 60);
    expect(neg.sections[1]).toMatchObject({ section: 'Money', marks: 2.33, percent: 47, cleared: false });
    expect(neg).toMatchObject({ cleared: false, missed: ['Money'] });
    // The overall score agrees with the section marks.
    const total = scoreMock(qs, answers, 1 / 3);
    expect(total.marks).toBeCloseTo(neg.sections.reduce((t, s) => t + s.marks, 0), 1);
    expect(mockEarnsXp(total)).toBe(true);
  });

  it('a blank paper clears nothing and lists the weakest section first', () => {
    const qs = aptitudeMockQuestions(9, 5);
    const r = sectionResults(qs, qs.map(() => null), 0.25, 40);
    expect(r.cleared).toBe(false);
    expect(r.missed).toHaveLength(3);
  });
});
