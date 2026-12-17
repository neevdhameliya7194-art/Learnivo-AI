/**
 * Builds CBSE board practice from the offline bank: chapter sets (written questions first, then
 * generated numericals) and board-style practice papers (an MCQ section plus, for Class 9–10, a
 * short-answer section with marking points). Class 11–12 chapters draw on the JEE/NEET bank
 * (compSet), which follows the same NCERT chapters. No AI, no internet; the same seed gives the same
 * paper.
 */
import { aptitudeRng } from './aptitude';
import { BOARD_SUBJECT_NAMES, boardChapter, boardChapters, isSeniorChapter, type BoardClass, type BoardQuestion, type BoardShort, type BoardSubject } from './board';
import { BOARD_BANK_8 } from './boardBank8';
import { BOARD_BANK_9, BOARD_SHORT_9 } from './boardBank9';
import { BOARD_BANK_10, BOARD_SHORT_10 } from './boardBank10';
import { BOARD_GEN_CHAPTERS, boardGenerated } from './boardGen';
import { compChapterStock, compSet } from './compPractice';
import { topicKeyOf } from './mastery';
import type { MockQuestion } from './mock';

export const BOARD_WRITTEN: readonly BoardQuestion[] = [...BOARD_BANK_8, ...BOARD_BANK_9, ...BOARD_BANK_10];
export const BOARD_SHORTS: readonly BoardShort[] = [...BOARD_SHORT_9, ...BOARD_SHORT_10];

/** How many questions a chapter can offer: written ones, and whether a generator can make more. */
export function boardChapterStock(chapterId: string): { written: number; generated: boolean; short: number } {
  if (isSeniorChapter(chapterId)) return { ...compChapterStock(chapterId), short: 0 };
  return {
    written: BOARD_WRITTEN.filter((q) => q.chapter === chapterId).length,
    generated: BOARD_GEN_CHAPTERS.includes(chapterId),
    short: BOARD_SHORTS.filter((s) => s.chapter === chapterId).length,
  };
}

function shuffle<T>(xs: T[], r: () => number): T[] {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [xs[i], xs[j]] = [xs[j]!, xs[i]!];
  }
  return xs;
}

/** Can the chapter make more questions on demand? */
function canGenerate(id: string): boolean {
  return isSeniorChapter(id) ? compChapterStock(id).generated : BOARD_GEN_CHAPTERS.includes(id);
}

/**
 * `count` questions drawn round-robin from `chapters` (a chapter listed twice is drawn twice as often).
 * Written questions come first, in a seeded order, then generated numericals. Prompts never repeat
 * within a set. Fewer come back only if the chapters run out of questions.
 */
export function boardSet(opts: { chapters: readonly string[]; count: number; seed: number }): BoardQuestion[] {
  const r = aptitudeRng(opts.seed);
  const chapters = opts.chapters.filter((id) => boardChapter(id));
  const count = Math.max(0, Math.floor(opts.count));
  const queues = new Map<string, BoardQuestion[]>();
  for (const id of new Set(chapters)) {
    if (isSeniorChapter(id)) {
      // The JEE/NEET bank already orders written questions first, then generated ones, without repeats.
      const senior = compSet({ chapters: [id], count, seed: opts.seed });
      queues.set(id, senior.map(({ source, ...q }) => ({ ...q, id: q.id.replace(/~\d+$/, ''), source: source === 'generated' ? 'generated' : 'original' })));
    } else {
      queues.set(id, shuffle(BOARD_WRITTEN.filter((q) => q.chapter === id), r));
    }
  }
  const out: BoardQuestion[] = [];
  const seen = new Set<string>();
  let genTries = 0;
  for (let round = 0; out.length < count && round < count * 4; round++) {
    let added = false;
    for (const id of shuffle([...chapters], r)) {
      if (out.length >= count) break;
      const queued = queues.get(id)?.shift();
      const q = queued ?? (!isSeniorChapter(id) && BOARD_GEN_CHAPTERS.includes(id) ? boardGenerated(id, opts.seed + 7919 * ++genTries) : null);
      if (!q || seen.has(q.prompt)) continue;
      seen.add(q.prompt);
      out.push({ ...q, id: `${q.id}~${out.length}` });
      added = true;
    }
    if (!added && !chapters.some((id) => canGenerate(id) && !isSeniorChapter(id))) break;
  }
  return out;
}

/** Chapters marked as usually carrying high marks (used when the student picks none). */
export function boardHighWeight(cls: BoardClass, subject: BoardSubject): string[] {
  const all = boardChapters(cls, subject);
  const heavy = all.filter((c) => c.boardWeight).map((c) => c.id);
  return heavy.length ? heavy : all.map((c) => c.id);
}

export interface BoardPaperSection {
  id: 'A' | 'B';
  title: string;
  /** What the section asks for, in plain words. */
  instructions: string;
  minutes: number;
  marks: number;
}

export interface BoardPaper {
  cls: BoardClass;
  subject: BoardSubject;
  seed: number;
  title: string;
  minutes: number;
  totalMarks: number;
  mcq: BoardQuestion[];
  shorts: BoardShort[];
  sections: BoardPaperSection[];
}

/** Section A size per class: Class 9–10 papers also have short answers, so their MCQ section is smaller. */
const MCQ_COUNT = { withShorts: 16, mcqOnly: 25 } as const;
const SHORT_PLAN = { two: 4, three: 4 } as const;

/**
 * A board-style practice paper (about half a board paper): Section A has 1-mark MCQs over all of the
 * subject's chapters (high-mark chapters drawn twice as often). For Class 9–10, Section B has
 * 2- and 3-mark short answers with marking points, spread over different chapters.
 * Class 8 (no board exam) and Class 11–12 papers are MCQ-only for now.
 */
export function boardPaper(cls: BoardClass, subject: BoardSubject, seed: number): BoardPaper {
  const chapters = boardChapters(cls, subject).filter((c) => {
    const s = boardChapterStock(c.id);
    return s.written > 0 || s.generated;
  });
  const weighted = chapters.flatMap((c) => (c.boardWeight ? [c.id, c.id] : [c.id]));
  const ids = new Set(chapters.map((c) => c.id));
  const pool = BOARD_SHORTS.filter((s) => ids.has(s.chapter));
  const withShorts = pool.length > 0;
  const mcq = boardSet({ chapters: weighted, count: withShorts ? MCQ_COUNT.withShorts : MCQ_COUNT.mcqOnly, seed });

  let shorts: BoardShort[] = [];
  if (withShorts) {
    const r = aptitudeRng(seed ^ 0x5bd1e995);
    const order = shuffle([...pool], r);
    const used = new Set<string>();
    const take = (marks: 2 | 3, n: number) => {
      const got: BoardShort[] = [];
      // First pass: one question per chapter; second pass allows a chapter again if needed.
      for (const pass of [0, 1]) {
        for (const s of order) {
          if (got.length >= n) break;
          if (s.marks !== marks || shorts.includes(s) || got.includes(s)) continue;
          if (pass === 0 && used.has(s.chapter)) continue;
          got.push(s);
          used.add(s.chapter);
        }
      }
      return got;
    };
    shorts = take(2, SHORT_PLAN.two);
    shorts = [...shorts, ...take(3, SHORT_PLAN.three)];
  }

  const mcqMarks = mcq.length;
  const shortMarks = shorts.reduce((n, s) => n + s.marks, 0);
  const minutes = withShorts ? 90 : 45;
  const mcqMinutes = withShorts ? Math.ceil(mcq.length * 1.5) : minutes;
  const sections: BoardPaperSection[] = [
    { id: 'A', title: 'Section A · Multiple choice', instructions: `${mcq.length} questions, 1 mark each. No negative marking.`, minutes: mcqMinutes, marks: mcqMarks },
  ];
  if (withShorts) {
    const twos = shorts.filter((s) => s.marks === 2).length;
    const threes = shorts.length - twos;
    sections.push({
      id: 'B',
      title: 'Section B · Short answers',
      instructions: `${twos} questions of 2 marks and ${threes} of 3 marks. Write each answer, then mark it against the marking points.`,
      minutes: minutes - mcqMinutes,
      marks: shortMarks,
    });
  }
  return {
    cls,
    subject,
    seed,
    title: `Class ${cls} ${BOARD_SUBJECT_NAMES[subject]} · board-style practice paper`,
    minutes,
    totalMarks: mcqMarks + shortMarks,
    mcq,
    shorts,
    sections,
  };
}

/** Section A as questions for the timed mock player (Knowledge DNA topics per chapter). */
export function boardMockQuestions(paper: BoardPaper): MockQuestion[] {
  const subject = BOARD_SUBJECT_NAMES[paper.subject];
  return paper.mcq.map((q, i) => {
    const ch = boardChapter(q.chapter);
    const { chapter: _c, source: _s, ...rest } = q;
    const name = ch?.name ?? q.chapter;
    return { ...rest, id: `${rest.id}-${i}`, sourceQuizId: '', topicKey: topicKeyOf(subject, name), topicLabel: `${subject} · ${name}` };
  });
}

/**
 * Self-marking for a short answer: the student ticks the marking points their answer covers.
 * Marks are shared equally between the points and rounded to the nearest half mark.
 */
export function boardShortScore(short: Pick<BoardShort, 'marks' | 'points'>, ticked: readonly boolean[]): number {
  const n = short.points.length;
  if (!n) return 0;
  const hit = short.points.filter((_, i) => ticked[i]).length;
  return Math.round(((short.marks * hit) / n) * 2) / 2;
}

/** Every chapter id used by the board bank (checked by tests against the chapter map). */
export function boardBankChapters(): string[] {
  return [...new Set([...BOARD_WRITTEN.map((q) => q.chapter), ...BOARD_SHORTS.map((s) => s.chapter), ...BOARD_GEN_CHAPTERS])];
}
