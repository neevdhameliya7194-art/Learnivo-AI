import { describe, expect, it } from 'vitest';
import { boardChapter, boardChapters } from '../src/board';
import { BOARD_SHORTS, BOARD_WRITTEN, boardBankChapters } from '../src/boardPractice';
import { isValidQuestion } from '../src/quiz';

const MARKUP = /https?:|www\.|\*\*|`|^#|\]\(|<\/?[a-z]/i;

describe('board MCQ bank (Class 8–10)', () => {
  it('every question is a valid single-answer MCQ with four distinct options and an explanation', () => {
    for (const q of BOARD_WRITTEN) {
      expect(isValidQuestion(q), q.id).toBe(true);
      expect(q.options, q.id).toHaveLength(4);
      expect(new Set(q.options.map((o) => o.trim().toLowerCase())).size, q.id).toBe(4);
      expect(q.explanation.length, q.id).toBeGreaterThan(15);
      expect(q.source).toBe('original');
      for (const text of [q.prompt, q.explanation, ...q.options]) expect(MARKUP.test(text), `${q.id}: ${text}`).toBe(false);
    }
  });

  it('ids are unique and every chapter exists in the Class 8–10 map', () => {
    expect(new Set(BOARD_WRITTEN.map((q) => q.id)).size).toBe(BOARD_WRITTEN.length);
    for (const q of BOARD_WRITTEN) {
      const ch = boardChapter(q.chapter);
      expect(ch, q.id).toBeDefined();
      expect(ch!.cls, q.id).toBeLessThanOrEqual(10);
    }
    for (const id of boardBankChapters()) expect(boardChapter(id), id).toBeDefined();
  });

  it('has at least 5 questions of mixed difficulty in every Class 8–10 chapter', () => {
    for (const cls of [8, 9, 10] as const) {
      for (const c of boardChapters(cls)) {
        const qs = BOARD_WRITTEN.filter((q) => q.chapter === c.id);
        expect(qs.length, c.id).toBeGreaterThanOrEqual(5);
        expect(new Set(qs.map((q) => q.difficulty)).size, c.id).toBeGreaterThanOrEqual(2);
      }
    }
  });

  it('spreads the right answer across all four positions', () => {
    const counts = [0, 0, 0, 0];
    for (const q of BOARD_WRITTEN) counts[q.answerIndex]!++;
    for (const n of counts) expect(n / BOARD_WRITTEN.length).toBeGreaterThan(0.12);
    // No chapter puts every answer in the same place.
    for (const id of new Set(BOARD_WRITTEN.map((q) => q.chapter))) {
      expect(new Set(BOARD_WRITTEN.filter((q) => q.chapter === id).map((q) => q.answerIndex)).size, id).toBeGreaterThanOrEqual(2);
    }
  });

  it('never repeats a prompt', () => {
    const prompts = BOARD_WRITTEN.map((q) => q.prompt.trim().toLowerCase());
    expect(new Set(prompts).size).toBe(prompts.length);
  });
});

describe('board short answers (Class 9–10)', () => {
  it('each has 2 or 3 marks, a model answer and 2–4 marking points', () => {
    expect(new Set(BOARD_SHORTS.map((s) => s.id)).size).toBe(BOARD_SHORTS.length);
    for (const s of BOARD_SHORTS) {
      expect([2, 3], s.id).toContain(s.marks);
      expect(s.points.length, s.id).toBeGreaterThanOrEqual(2);
      expect(s.points.length, s.id).toBeLessThanOrEqual(4);
      expect(s.model.length, s.id).toBeGreaterThan(30);
      expect(s.points.every((p) => p.trim().length > 3), s.id).toBe(true);
      for (const text of [s.prompt, s.model, ...s.points]) expect(MARKUP.test(text), `${s.id}: ${text}`).toBe(false);
    }
  });

  it('every Class 9–10 chapter has 2–3 short answers, with both 2- and 3-mark questions per class and subject', () => {
    for (const cls of [9, 10] as const) {
      for (const c of boardChapters(cls)) {
        const n = BOARD_SHORTS.filter((s) => s.chapter === c.id).length;
        expect(n, c.id).toBeGreaterThanOrEqual(2);
        expect(n, c.id).toBeLessThanOrEqual(3);
      }
      for (const subject of ['maths', 'science'] as const) {
        const ids = new Set(boardChapters(cls, subject).map((c) => c.id));
        const marks = BOARD_SHORTS.filter((s) => ids.has(s.chapter)).map((s) => s.marks);
        expect(marks.filter((m) => m === 2).length).toBeGreaterThanOrEqual(4);
        expect(marks.filter((m) => m === 3).length).toBeGreaterThanOrEqual(4);
      }
    }
    expect(BOARD_SHORTS.every((s) => boardChapter(s.chapter)!.cls >= 9)).toBe(true);
  });
});
