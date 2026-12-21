import { describe, expect, it } from 'vitest';
import {
  chapterProgress,
  filterOfficial,
  officialBank,
  officialBankQuestion,
  officialChapterById,
  officialChapterList,
  officialYears,
  pickCustomTest,
  type PyqProgress,
} from '../src/officialChapters';
import { OFFICIAL_CHAPTER_IDS, OFFICIAL_QUESTION_CHAPTERS } from '../src/officialJeeChapters';
import { OFFICIAL_PAPERS, officialQuestionsOf } from '../src/officialPapers';

const bank = officialBank();
const total = OFFICIAL_PAPERS.reduce((n, p) => n + officialQuestionsOf(p.id).length, 0);

describe('chapter-wise official questions', () => {
  it('sorts every usable official question into exactly one known chapter of its own subject', () => {
    expect(bank).toHaveLength(total);
    const lines = OFFICIAL_QUESTION_CHAPTERS.split('\n');
    expect(lines).toHaveLength(total);
    expect(new Set(lines.map((l) => l.split(':')[0])).size).toBe(total);
    for (const e of bank) {
      const ch = officialChapterById(e.chapter);
      expect(ch, e.chapter).toBeDefined();
      const subj = { Mathematics: 'maths', Physics: 'physics', Chemistry: 'chemistry' }[e.question.subject];
      expect(ch!.subject).toBe(subj);
    }
    expect(OFFICIAL_CHAPTER_IDS.every((id) => id === 'other' || officialChapterById(id))).toBe(true);
  });

  it('lists chapters with counts that add up to each subject, "Other" last', () => {
    for (const subject of ['maths', 'physics', 'chemistry'] as const) {
      const list = officialChapterList(subject);
      const inSubject = bank.filter((e) => officialChapterById(e.chapter)!.subject === subject).length;
      expect(list.reduce((n, c) => n + c.count, 0)).toBe(inSubject);
      expect(list.length).toBeGreaterThanOrEqual(10);
      const others = list.findIndex((c) => c.id.endsWith('-other'));
      if (others >= 0) expect(others).toBe(list.length - 1);
      // Only a small share may stay unsorted.
      expect((list.find((c) => c.id.endsWith('-other'))?.count ?? 0) / inSubject).toBeLessThan(0.05);
    }
  });

  it('orders newest papers first and knows the years', () => {
    expect(officialYears()).toEqual([2026, 2025]);
    expect(bank[0]!.year).toBe(2026);
    expect(bank[bank.length - 1]!.year).toBe(2025);
  });

  it('filters by year, type and the student’s progress', () => {
    const ch = bank[0]!.chapter;
    const inCh = bank.filter((e) => e.chapter === ch);
    const [a, b, c] = inCh;
    const progress: Record<string, PyqProgress> = {
      [a!.question.ref.qid]: { status: 'correct', at: '2026-12-18T10:00:00Z' },
      [b!.question.ref.qid]: { status: 'incorrect', at: '2026-12-18T10:00:00Z', bookmarked: true },
      [c!.question.ref.qid]: { bookmarked: true },
    };
    expect(filterOfficial(inCh, progress, { status: 'correct' }).map((e) => e.question.ref.qid)).toEqual([a!.question.ref.qid]);
    expect(filterOfficial(inCh, progress, { status: 'incorrect' })).toHaveLength(1);
    expect(filterOfficial(inCh, progress, { status: 'bookmarked' })).toHaveLength(2);
    expect(filterOfficial(inCh, progress, { status: 'unattempted' })).toHaveLength(inCh.length - 2);
    expect(filterOfficial(inCh, {}, { years: [2025] }).every((e) => e.year === 2025)).toBe(true);
    expect(filterOfficial(inCh, {}, { type: 'numeric' }).every((e) => e.question.type === 'numeric')).toBe(true);
    const p = chapterProgress(inCh, progress);
    expect(p).toEqual({ total: inCh.length, attempted: 2, correct: 1, accuracy: 0.5 });
    expect(chapterProgress(inCh, {}).accuracy).toBeNull();
  });

  it('builds a custom test with an even share from each chapter and no repeats', () => {
    const [x, y] = officialChapterList('physics');
    let seed = 1;
    const random = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
    const test = pickCustomTest(bank, [x!.id, y!.id], 10, random);
    expect(test).toHaveLength(10);
    expect(new Set(test.map((e) => e.question.ref.qid)).size).toBe(10);
    expect(test.filter((e) => e.chapter === x!.id)).toHaveLength(5);
    // Asking for more than exist gives all that exist.
    const small = officialChapterList('maths').at(-1)!;
    expect(pickCustomTest(bank, [small.id], 10_000, random)).toHaveLength(small.count);
  });

  it('turns an entry into a quiz question counted under its chapter', () => {
    const e = bank.find((x) => x.chapter === 'phy-current') ?? bank[0]!;
    const q = officialBankQuestion(e);
    expect(q.official?.qid).toBe(e.question.ref.qid);
    expect(q.topicLabel).toBe(`${e.question.subject} · ${officialChapterById(e.chapter)!.name}`);
    expect(q.topicKey).not.toContain('official');
  });
});
