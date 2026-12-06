import { describe, expect, it } from 'vitest';
import { formatClock, mockEarnsXp, mockTimeLeft, pickMockQuestions, scoreMock, suggestedMinutes, type MockQuestion } from '../src';

const q = (id: string, topic: string, answerIndex = 0, prompt = `Question ${id}?`): MockQuestion => ({
  id,
  prompt,
  options: ['A', 'B', 'C', 'D'],
  answerIndex,
  explanation: '',
  sourceQuizId: `quiz-${topic}`,
  topicKey: topic,
  topicLabel: topic.toUpperCase(),
});

describe('mock exam paper', () => {
  const pool = [...Array.from({ length: 12 }, (_, i) => q(`os${i}`, 'os')), ...Array.from({ length: 3 }, (_, i) => q(`dbms${i}`, 'dbms'))];

  it('is reproducible for the same seed and differs for another', () => {
    const a = pickMockQuestions(pool, 8, 'seed-1').map((x) => x.id);
    expect(pickMockQuestions(pool, 8, 'seed-1').map((x) => x.id)).toEqual(a);
    expect(pickMockQuestions(pool, 8, 'seed-2').map((x) => x.id)).not.toEqual(a);
  });

  it('spreads questions across topics instead of filling from the biggest one', () => {
    const paper = pickMockQuestions(pool, 6, 's');
    expect(paper.filter((x) => x.topicKey === 'dbms')).toHaveLength(3);
    expect(paper).toHaveLength(6);
  });

  it('never repeats a question and stops when the pool runs out', () => {
    const withDupes = [...pool, q('copy', 'os', 0, '  question OS0? ')];
    const paper = pickMockQuestions(withDupes, 100, 's');
    expect(paper).toHaveLength(15);
    expect(new Set(paper.map((x) => x.prompt.trim().toLowerCase())).size).toBe(15);
  });

  it('suggests exam-style time within limits', () => {
    expect(suggestedMinutes(10)).toBe(15);
    expect(suggestedMinutes(3)).toBe(5);
    expect(suggestedMinutes(21)).toBe(35);
    expect(suggestedMinutes(500)).toBe(180);
  });
});

describe('mock exam timer', () => {
  it('counts down from the stored end time and never goes negative', () => {
    const now = new Date('2026-12-06T10:00:00Z');
    expect(mockTimeLeft('2026-12-06T10:15:00Z', now)).toBe(15 * 60_000);
    expect(mockTimeLeft('2026-12-06T09:59:00Z', now)).toBe(0);
  });

  it('formats the clock', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(59_001)).toBe('1:00');
    expect(formatClock(9 * 60_000 + 5_000)).toBe('9:05');
    expect(formatClock(3_600_000 + 61_000)).toBe('1:01:01');
  });
});

describe('mock exam scoring', () => {
  const paper = [q('1', 'os', 0), q('2', 'os', 1), q('3', 'dbms', 2), q('4', 'dbms', 3)];

  it('scores without negative marking', () => {
    const s = scoreMock(paper, [0, 0, 2, null]);
    expect(s).toMatchObject({ correct: 2, wrong: 1, skipped: 1, marks: 2, maxMarks: 4, percent: 50, accuracy: 67 });
  });

  it('applies negative marking to wrong answers only, never to skipped ones', () => {
    expect(scoreMock(paper, [0, 0, 2, null], 0.25).marks).toBe(1.75);
    expect(scoreMock(paper, [1, 0, 0, 0], 1 / 3).marks).toBe(-1.33);
    expect(scoreMock(paper, [1, 0, 0, 0], 1 / 3).percent).toBe(0);
    expect(scoreMock(paper, [null, null, null, null], 1 / 3)).toMatchObject({ marks: 0, accuracy: null, skipped: 4 });
  });

  it('treats out-of-range answers as skipped', () => {
    expect(scoreMock(paper, [7, -1, undefined, 3]).skipped).toBe(3);
  });

  it('breaks the score down by topic, weakest first', () => {
    const s = scoreMock(paper, [0, 1, 0, null]);
    expect(s.byTopic.map((t) => [t.topicKey, t.percent])).toEqual([
      ['dbms', 0],
      ['os', 100],
    ]);
    expect(s.byTopic[0]).toMatchObject({ label: 'DBMS', wrong: 1, skipped: 1, total: 2 });
  });

  it('awards mock XP only for a real attempt', () => {
    const ten = Array.from({ length: 10 }, (_, i) => q(`${i}`, 'os'));
    expect(mockEarnsXp(scoreMock(ten, [0, 0, 0, 0, 0]))).toBe(true);
    expect(mockEarnsXp(scoreMock(ten, [0, 0, 0, 0]))).toBe(false);
    expect(mockEarnsXp(scoreMock(paper, [0, 1, 2, 3]))).toBe(false);
  });
});
