import { describe, expect, it } from 'vitest';
import { BOARD_CLASSES, boardChapters, boardSubjects } from '../src/board';
import { boardChapterStock, boardHighWeight, boardMockQuestions, boardPaper, boardSet, boardShortScore } from '../src/boardPractice';

describe('board practice sets', () => {
  it('every chapter of every class has questions to offer', () => {
    for (const cls of BOARD_CLASSES) {
      for (const c of boardChapters(cls)) {
        const s = boardChapterStock(c.id);
        expect(s.written > 0 || s.generated, c.id).toBe(true);
      }
    }
  });

  it('builds a set of the requested size from the chosen chapters only, with no repeated prompt', () => {
    const set = boardSet({ chapters: ['m10-ap', 's10-life'], count: 20, seed: 11 });
    expect(set).toHaveLength(20);
    expect(new Set(set.map((q) => q.prompt)).size).toBe(20);
    expect(new Set(set.map((q) => q.chapter))).toEqual(new Set(['m10-ap', 's10-life']));
    expect(new Set(set.map((q) => q.id)).size).toBe(20);
    expect(boardSet({ chapters: ['m10-ap', 's10-life'], count: 20, seed: 11 })).toEqual(set);
  });

  it('serves written questions first, then generated numericals', () => {
    const set = boardSet({ chapters: ['m10-ap'], count: 12, seed: 5 });
    expect(set).toHaveLength(12);
    const firstGenerated = set.findIndex((q) => q.source === 'generated');
    expect(firstGenerated).toBe(boardChapterStock('m10-ap').written);
    expect(set.slice(firstGenerated).every((q) => q.source === 'generated')).toBe(true);
  });

  it('stops short instead of repeating when a written-only chapter runs out', () => {
    const set = boardSet({ chapters: ['m9-euclid'], count: 30, seed: 2 });
    expect(set.length).toBe(boardChapterStock('m9-euclid').written);
  });

  it('draws Class 11–12 chapters from the JEE/NEET bank', () => {
    const set = boardSet({ chapters: ['phy-current', 'bio-genetics'], count: 15, seed: 8 });
    expect(set).toHaveLength(15);
    expect(new Set(set.map((q) => q.prompt)).size).toBe(15);
    expect(set.every((q) => q.source === 'original' || q.source === 'generated')).toBe(true);
    expect(new Set(set.map((q) => q.chapter))).toEqual(new Set(['phy-current', 'bio-genetics']));
  });

  it('ignores unknown chapters and handles an empty pick', () => {
    expect(boardSet({ chapters: ['nope'], count: 10, seed: 1 })).toEqual([]);
    expect(boardSet({ chapters: [], count: 10, seed: 1 })).toEqual([]);
  });

  it('suggests high-mark chapters when none are picked', () => {
    expect(boardHighWeight(10, 'maths')).toContain('m10-quadratic');
    expect(boardHighWeight(10, 'maths')).not.toContain('m10-real');
    // Class 8 has no hints, so every chapter is used.
    expect(boardHighWeight(8, 'science')).toHaveLength(boardChapters(8, 'science').length);
  });
});

describe('board-style papers', () => {
  it('Class 9–10 papers have an MCQ section and a short-answer section with marks and time', () => {
    for (const cls of [9, 10] as const) {
      for (const subject of boardSubjects(cls)) {
        for (const seed of [1, 2, 3, 99]) {
          const p = boardPaper(cls, subject, seed);
          expect(p.mcq).toHaveLength(16);
          expect(p.shorts).toHaveLength(8);
          expect(p.shorts.filter((s) => s.marks === 2)).toHaveLength(4);
          expect(p.shorts.filter((s) => s.marks === 3)).toHaveLength(4);
          expect(p.totalMarks).toBe(16 + 8 + 12);
          expect(p.sections.map((s) => s.id)).toEqual(['A', 'B']);
          expect(p.sections.reduce((n, s) => n + s.minutes, 0)).toBe(p.minutes);
          expect(p.sections.reduce((n, s) => n + s.marks, 0)).toBe(p.totalMarks);
          expect(new Set(p.mcq.map((q) => q.prompt)).size).toBe(p.mcq.length);
          expect(new Set(p.shorts.map((s) => s.id)).size).toBe(p.shorts.length);
          // Short answers are spread over 8 different chapters.
          expect(new Set(p.shorts.map((s) => s.chapter)).size).toBe(8);
          const ids = new Set(boardChapters(cls, subject).map((c) => c.id));
          expect(p.mcq.every((q) => ids.has(q.chapter)) && p.shorts.every((s) => ids.has(s.chapter))).toBe(true);
        }
      }
    }
  });

  it('Class 8, 11 and 12 papers are MCQ-only', () => {
    for (const [cls, subject] of [[8, 'maths'], [11, 'physics'], [12, 'biology'], [12, 'maths']] as const) {
      const p = boardPaper(cls, subject, 7);
      expect(p.mcq).toHaveLength(25);
      expect(p.shorts).toHaveLength(0);
      expect(p.sections).toHaveLength(1);
      expect(p.totalMarks).toBe(25);
      expect(new Set(p.mcq.map((q) => q.prompt)).size).toBe(25);
    }
  });

  it('is the same paper for the same seed', () => {
    expect(boardPaper(10, 'science', 123)).toEqual(boardPaper(10, 'science', 123));
    expect(boardPaper(10, 'science', 123).mcq.map((q) => q.prompt)).not.toEqual(boardPaper(10, 'science', 124).mcq.map((q) => q.prompt));
  });

  it('turns Section A into mock questions with Knowledge DNA topics', () => {
    const p = boardPaper(10, 'maths', 4);
    const mq = boardMockQuestions(p);
    expect(mq).toHaveLength(p.mcq.length);
    expect(new Set(mq.map((q) => q.id)).size).toBe(mq.length);
    expect(mq.every((q) => q.topicLabel.startsWith('Mathematics · '))).toBe(true);
  });

  it('self-marks a short answer by the share of points covered, to the nearest half mark', () => {
    const s = { marks: 3 as const, points: ['a', 'b', 'c'] };
    expect(boardShortScore(s, [true, true, true])).toBe(3);
    expect(boardShortScore(s, [true, false, true])).toBe(2);
    expect(boardShortScore(s, [])).toBe(0);
    expect(boardShortScore({ marks: 2, points: ['a', 'b', 'c'] }, [true, false, false])).toBe(0.5);
    expect(boardShortScore({ marks: 3, points: ['a', 'b'] }, [true, false])).toBe(1.5);
  });
});
