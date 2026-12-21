import { describe, expect, it } from 'vitest';
import { analyseMock, scoreMock } from '../src/mock';
import {
  isCompletePaper,
  OFFICIAL_PAPERS,
  OFFICIAL_SUBJECTS,
  officialFileMatches,
  officialImageValid,
  officialPaper,
  officialPaperQuestions,
  officialPaperTitle,
  officialQuestionsOf,
} from '../src/officialPapers';
import { correctAnswerText, isAnswerCorrect, isValidQuestion } from '../src/quiz';

describe('official NTA paper index', () => {
  it('lists 18 JEE Main papers from NTA’s own file server, 16 of them complete', () => {
    expect(OFFICIAL_PAPERS).toHaveLength(18);
    expect(OFFICIAL_PAPERS.filter(isCompletePaper)).toHaveLength(16);
    for (const p of OFFICIAL_PAPERS) {
      expect(p.url).toMatch(/^https:\/\/cdnbbsr\.s3waas\.gov\.in\/.+\.pdf$/);
      expect(p.key.url).toMatch(/^https:\/\/cdnbbsr\.s3waas\.gov\.in\/.+\.pdf$/);
      expect(p.sha256).toMatch(/^[0-9a-f]{64}$/);
      expect(p.size).toBeGreaterThan(100_000);
      expect(p.usable).toBeLessThanOrEqual(p.total);
      expect(OFFICIAL_SUBJECTS.reduce((s, x) => s + p.bySubject[x], 0)).toBe(p.usable);
      expect(new Set(OFFICIAL_PAPERS.map((x) => x.id)).size).toBe(OFFICIAL_PAPERS.length);
    }
  });

  it('decodes every question with in-file pictures and an answer of the right shape', () => {
    let total = 0;
    for (const p of OFFICIAL_PAPERS) {
      const qs = officialQuestionsOf(p.id);
      expect(qs).toHaveLength(p.usable);
      total += qs.length;
      let last = 0;
      for (const q of qs) {
        expect(q.ref.n).toBeGreaterThan(last);
        last = q.ref.n;
        expect(q.ref.qid).toMatch(/^\d{5,}$/);
        for (const side of [q.ref.en, ...(q.ref.hi ? [q.ref.hi] : [])]) {
          expect(side.stem.length).toBeGreaterThan(0);
          expect(side.options).toHaveLength(q.type === 'mcq' ? 4 : 0);
          for (const img of [...side.stem, ...side.options.flat()]) {
            const [o, l, w, h] = img;
            expect(o).toBeGreaterThan(0);
            expect(l).toBeGreaterThan(4);
            expect(o + l).toBeLessThanOrEqual(p.size);
            expect(w).toBeGreaterThan(0);
            expect(h).toBeGreaterThan(0);
          }
        }
        if (q.answer.kind === 'options') q.answer.correct.forEach((i) => expect([0, 1, 2, 3]).toContain(i));
        if (q.answer.kind === 'numeric') q.answer.values.forEach((v) => expect(Number.isInteger(v)).toBe(true));
        if (q.type === 'numeric') expect(q.answer.kind === 'options').toBe(false);
      }
    }
    expect(total).toBe(1295);
  });

  it('keeps answers that were checked by hand (2 April 2026, Shift 1)', () => {
    const qs = officialQuestionsOf('jee-2026-04-02-s1');
    // Q1: roots α, α+2 → n = 7, α = −5, n + α = 2 → option 3 ("2").
    expect(qs.find((q) => q.ref.n === 1)?.answer).toEqual({ kind: 'options', correct: [2] });
    // Q26: ½ε₀E² is energy per volume, M L⁻¹ T⁻² → 2a − b + c = 1 → option 2 ("1").
    expect(qs.find((q) => q.ref.n === 26)?.answer).toEqual({ kind: 'options', correct: [1] });
  });

  it('titles papers by date and shift', () => {
    expect(officialPaperTitle({ date: '2026-04-02', shift: 1 })).toBe('2 April 2026 · Shift 1');
  });
});

describe('official questions as quiz questions', () => {
  const paper = officialPaper('jee-2026-04-02-s1')!;
  const qs = officialPaperQuestions(paper.id);

  it('builds valid questions for a full paper and for one subject', () => {
    expect(qs).toHaveLength(75);
    expect(officialPaperQuestions(paper.id, 'Physics')).toHaveLength(paper.bySubject.Physics);
    for (const q of qs) {
      expect(isValidQuestion(q)).toBe(true);
      expect(q.official?.paper).toBe(paper.id);
      expect(q.topicLabel).toMatch(/^(Mathematics|Physics|Chemistry) · Official papers$/);
    }
  });

  it('marks the official option right and the others wrong', () => {
    const q1 = qs[0]!;
    expect(isAnswerCorrect(q1, 2)).toBe(true);
    expect(isAnswerCorrect(q1, 0)).toBe(false);
    expect(isAnswerCorrect(q1, null)).toBe(false);
  });

  it('follows NTA’s special cases: several accepted answers, dropped questions, any whole number', () => {
    const multi = officialPaperQuestions('jee-2026-04-06-s2').find((q) => q.official?.n === 45)!;
    expect([0, 1, 2, 3].map((i) => isAnswerCorrect(multi, i))).toEqual([true, false, true, false]);
    expect(correctAnswerText(multi)).toBe('Option A or Option C');

    const both = officialPaperQuestions('jee-2025-04-03-s2').find((q) => q.official?.n === 22)!;
    expect(isAnswerCorrect(both, 38)).toBe(true);
    expect(isAnswerCorrect(both, -38)).toBe(true);
    expect(isAnswerCorrect(both, 37)).toBe(false);

    const dropped = officialPaperQuestions('jee-2026-04-04-s1').find((q) => q.official?.n === 36)!;
    expect(dropped.dropped).toBe(true);
    expect(isAnswerCorrect(dropped, null)).toBe(true);
    expect(isAnswerCorrect(dropped, 1)).toBe(true);

    const any = officialPaperQuestions('jee-2026-04-05-s1').find((q) => q.official?.n === 25)!;
    expect(isAnswerCorrect(any, 0)).toBe(true);
    expect(isAnswerCorrect(any, 17)).toBe(true);
    expect(isAnswerCorrect(any, -1)).toBe(false);
    expect(isAnswerCorrect(any, 2.5)).toBe(false);
  });

  it('gives full marks for a dropped question even when it was skipped', () => {
    const paperQs = officialPaperQuestions('jee-2026-04-04-s1');
    const i = paperQs.findIndex((q) => q.dropped);
    const answers = paperQs.map(() => null);
    const score = scoreMock(paperQs, answers, 0.25);
    expect(score.correct).toBe(1);
    expect(score.skipped).toBe(74);
    const a = analyseMock({ questions: paperQs, answers, negative: 0.25, timeAllowedMs: 1, timeUsedMs: 1 });
    expect(a.perQuestion[i]!.status).toBe('correct');
  });
});

describe('checking the downloaded file', () => {
  it('accepts only the exact indexed file', () => {
    const p = { size: 10, sha256: 'ab'.repeat(32) };
    expect(officialFileMatches(p, 10, 'AB'.repeat(32))).toBe(true);
    expect(officialFileMatches(p, 11, 'ab'.repeat(32))).toBe(false);
    expect(officialFileMatches(p, 10, 'cd'.repeat(32))).toBe(false);
  });

  it('accepts only picture ranges that look like a JPEG inside the file', () => {
    const bytes = new Uint8Array([0, 0xff, 0xd8, 1, 2, 3, 0xff, 0xd9, 0]);
    expect(officialImageValid(bytes, [1, 7, 1, 1])).toBe(true);
    expect(officialImageValid(bytes, [0, 7, 1, 1])).toBe(false);
    expect(officialImageValid(bytes, [1, 9, 1, 1])).toBe(false);
  });
});
