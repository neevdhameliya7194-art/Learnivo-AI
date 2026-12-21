/**
 * Chapter-wise official JEE Main questions (ADR-278): the bank of real NTA questions sorted by
 * syllabus chapter, with filters by year, type and the student's own progress, as question-bank apps
 * such as MARKS offer. Chapters reuse Learnivo's JEE chapter map (competitive.ts) plus two units of
 * NTA's syllabus it does not list. The chapter of each question was read from NTA's pictures by an AI
 * model at build time and spot-checked by hand, so the screen says the sorting may be wrong now and then.
 */
import { COMP_CHAPTERS, type CompSubject } from './competitive';
import { topicKeyOf } from './mastery';
import type { MockQuestion } from './mock';
import { OFFICIAL_CHAPTER_IDS, OFFICIAL_QUESTION_CHAPTERS } from './officialJeeChapters';
import { OFFICIAL_PAPERS, officialQuestionsOf, officialQuizQuestion, type OfficialPaperMeta, type OfficialQuestion, type OfficialSubject } from './officialPapers';

export interface OfficialChapter {
  id: string;
  subject: CompSubject;
  name: string;
  /** Listed among the most repeated chapters (competitive.ts). */
  often: boolean;
}

/** NTA syllabus units that Learnivo's practice chapters do not list. */
export const OFFICIAL_EXTRA_CHAPTERS: readonly OfficialChapter[] = [
  { id: 'math-trig', subject: 'maths', name: 'Trigonometry', often: false },
  { id: 'chem-practical', subject: 'chemistry', name: 'Practical chemistry and purification', often: false },
  { id: 'phy-other', subject: 'physics', name: 'Other physics', often: false },
  { id: 'chem-other', subject: 'chemistry', name: 'Other chemistry', often: false },
  { id: 'math-other', subject: 'maths', name: 'Other mathematics', often: false },
];

const SUBJECT_OF: Record<OfficialSubject, CompSubject> = { Mathematics: 'maths', Physics: 'physics', Chemistry: 'chemistry' };
export const officialSubjectOf = (s: OfficialSubject): CompSubject => SUBJECT_OF[s];

let chapterByQid: Map<string, string> | null = null;
function chapters(): Map<string, string> {
  if (chapterByQid) return chapterByQid;
  chapterByQid = new Map();
  for (const line of OFFICIAL_QUESTION_CHAPTERS.split('\n')) {
    const [qid, idx] = line.split(':');
    const id = OFFICIAL_CHAPTER_IDS[Number(idx)];
    if (qid && id) chapterByQid.set(qid, id);
  }
  return chapterByQid;
}

/** The chapter of an official question; "other" ones go to the subject's "Other …" chapter. */
export function officialChapterOf(q: Pick<OfficialQuestion, 'subject'> & { ref: { qid: string } }): string {
  const id = chapters().get(q.ref.qid);
  const subj = SUBJECT_OF[q.subject];
  const fallback = subj === 'maths' ? 'math-other' : subj === 'physics' ? 'phy-other' : 'chem-other';
  return !id || id === 'other' ? fallback : id;
}

/** Every chapter that has official questions, with the question count, most questions first within a subject. */
export interface OfficialChapterCount extends OfficialChapter {
  count: number;
}

export interface OfficialBankEntry {
  question: OfficialQuestion;
  paper: OfficialPaperMeta;
  chapter: string;
  year: number;
}

let bank: OfficialBankEntry[] | null = null;
/** Every usable official question with its paper, chapter and year, newest paper first, then NTA's order. */
export function officialBank(): OfficialBankEntry[] {
  if (bank) return bank;
  bank = [...OFFICIAL_PAPERS]
    .sort((a, b) => b.date.localeCompare(a.date) || b.shift - a.shift)
    .flatMap((paper) => officialQuestionsOf(paper.id).map((question) => ({ question, paper, chapter: officialChapterOf(question), year: Number(paper.date.slice(0, 4)) })));
  return bank;
}

export function officialChapterList(subject: CompSubject): OfficialChapterCount[] {
  const counts = new Map<string, number>();
  for (const e of officialBank()) if (SUBJECT_OF[e.question.subject] === subject) counts.set(e.chapter, (counts.get(e.chapter) ?? 0) + 1);
  const known: OfficialChapter[] = [...COMP_CHAPTERS.filter((c) => c.subject === subject && c.exams.includes('jee')).map(({ id, subject: s, name, often }) => ({ id, subject: s, name, often })), ...OFFICIAL_EXTRA_CHAPTERS.filter((c) => c.subject === subject)];
  return known
    .map((c) => ({ ...c, count: counts.get(c.id) ?? 0 }))
    .filter((c) => c.count > 0)
    .sort((a, b) => Number(a.id.endsWith('-other')) - Number(b.id.endsWith('-other')) || b.count - a.count || a.name.localeCompare(b.name));
}

export function officialChapterById(id: string): OfficialChapter | undefined {
  const c = COMP_CHAPTERS.find((x) => x.id === id);
  if (c) return { id: c.id, subject: c.subject, name: c.name, often: c.often };
  return OFFICIAL_EXTRA_CHAPTERS.find((x) => x.id === id);
}

// ---------- the student's progress and filters ----------
/** What the student last did with a question: right, wrong (on their latest try) or nothing yet. */
export type PyqStatus = 'correct' | 'incorrect';
export interface PyqProgress {
  status?: PyqStatus;
  bookmarked?: boolean;
  /** ISO time of the latest attempt. */
  at?: string;
  /** Seconds spent on the latest attempt, when timed. */
  secs?: number;
  /** The student's own note on the question. */
  note?: string;
}

export type PyqStatusFilter = 'all' | 'unattempted' | 'incorrect' | 'correct' | 'bookmarked';
export type PyqTypeFilter = 'all' | 'mcq' | 'numeric';

export interface PyqFilter {
  years?: readonly number[];
  status?: PyqStatusFilter;
  type?: PyqTypeFilter;
}

export function filterOfficial(entries: readonly OfficialBankEntry[], progress: Readonly<Record<string, PyqProgress>>, f: PyqFilter): OfficialBankEntry[] {
  return entries.filter((e) => {
    if (f.years?.length && !f.years.includes(e.year)) return false;
    if (f.type && f.type !== 'all' && e.question.type !== f.type) return false;
    const p = progress[e.question.ref.qid];
    switch (f.status ?? 'all') {
      case 'unattempted':
        return !p?.status;
      case 'incorrect':
        return p?.status === 'incorrect';
      case 'correct':
        return p?.status === 'correct';
      case 'bookmarked':
        return !!p?.bookmarked;
      default:
        return true;
    }
  });
}

export interface ChapterProgress {
  total: number;
  attempted: number;
  correct: number;
  /** Share right of those attempted, or null with no attempts (never shown as 0 %). */
  accuracy: number | null;
}

export function chapterProgress(entries: readonly OfficialBankEntry[], progress: Readonly<Record<string, PyqProgress>>): ChapterProgress {
  let attempted = 0;
  let correct = 0;
  for (const e of entries) {
    const s = progress[e.question.ref.qid]?.status;
    if (s) attempted++;
    if (s === 'correct') correct++;
  }
  return { total: entries.length, attempted, correct, accuracy: attempted ? correct / attempted : null };
}

/** The years that have official papers, newest first. */
export const officialYears = (): number[] => [...new Set(OFFICIAL_PAPERS.map((p) => Number(p.date.slice(0, 4))))].sort((a, b) => b - a);

/**
 * Picks questions for a custom test: an even share from each chosen chapter (as far as each has),
 * filled up from the others, never the same question twice. `random` is injectable for tests.
 */
export function pickCustomTest(entries: readonly OfficialBankEntry[], chapterIds: readonly string[], count: number, random: () => number = Math.random): OfficialBankEntry[] {
  const pools = chapterIds.map((id) => shuffle(entries.filter((e) => e.chapter === id), random));
  const picked: OfficialBankEntry[] = [];
  let i = 0;
  while (picked.length < count && pools.some((p) => p.length)) {
    const pool = pools[i % pools.length]!;
    const next = pool.shift();
    if (next) picked.push(next);
    i++;
  }
  return picked;
}

function shuffle<T>(xs: T[], random: () => number): T[] {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}

/**
 * An official question as a quiz question, counted under its chapter (so progress and Knowledge DNA
 * show "Rotational motion", not "Official papers").
 */
export function officialBankQuestion(e: OfficialBankEntry): MockQuestion {
  const q = officialQuizQuestion(e.question, e.paper);
  const name = officialChapterById(e.chapter)?.name ?? 'Official papers';
  return { ...q, topicKey: topicKeyOf(e.question.subject, name), topicLabel: `${e.question.subject} · ${name}` };
}
