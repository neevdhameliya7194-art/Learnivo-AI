/**
 * The chapter-wise question bank behind the PYQ screens (ADR-279), for JEE Main, JEE Advanced and NEET.
 * - JEE Main: NTA's official questions (pictures from NTA's own papers, NTA's answer key), tagged at
 *   build time with chapter, topic, estimated difficulty and format (officialJeeTags.ts).
 * - Everywhere: Learnivo's own practice questions written in the style of past papers (never official
 *   text), labelled as such.
 * Also the chapter statistics, filters, sorting and test picking the screens offer. Pure functions; the
 * student's progress is passed in.
 */
import { BIO_BANK } from './compBankBio';
import { CONCEPT_BANK } from './compBankConcepts';
import type { CompQuestion } from './competitive';
import { topicKeyOf } from './mastery';
import type { MockQuestion } from './mock';
import { officialBank, officialBankQuestion, type OfficialBankEntry, type PyqProgress } from './officialChapters';
import { OFFICIAL_QUESTION_TAGS, OFFICIAL_TAG_FORMATS } from './officialJeeTags';
import { PYQ_OWN_TAGS } from './pyqOwnTags';
import { PYQ_CHAPTER_SPLITS, pyqChapter, pyqChaptersFor, type PyqChapter, type PyqExamId, type PyqSubject } from './pyqSyllabus';

/** A stored chapter and topic, moved to the chapter it lives in now (some chapters were split). */
function resolve(chapter: string, topic: number): { chapter: string; topic: number } {
  const to = PYQ_CHAPTER_SPLITS[chapter]?.[topic];
  return to ? { chapter: to[0], topic: to[1] } : { chapter, topic };
}

export type PyqDifficulty = 'easy' | 'medium' | 'tough';
export type PyqFormat = (typeof OFFICIAL_TAG_FORMATS)[number];
export const PYQ_FORMAT_LABEL: Record<PyqFormat, string> = {
  diagram: 'Diagram based',
  graph: 'Graph based',
  'two-statement': 'Two statement',
  'assertion-reason': 'Assertion & reason',
  'multi-statement': 'Multiple statement',
  'match-list': 'Match the list',
  sequence: 'Sequence / order',
  experiment: 'Experiment based',
  table: 'Table based',
  paragraph: 'Paragraph',
};

export interface PyqItem {
  /** Progress key: NTA's question id for official ones, "own:<id>" for Learnivo's. */
  id: string;
  exam: PyqExamId;
  subject: PyqSubject;
  chapter: string;
  /** Index into the chapter's topics, or -1 when not sorted to a topic. */
  topic: number;
  difficulty: PyqDifficulty;
  formats: readonly PyqFormat[];
  type: 'mcq' | 'numeric';
  /** Exam year for official questions; null for Learnivo's own. */
  year: number | null;
  /** "JEE Main 2026 (8 Apr · Shift 2)" or "Learnivo practice · past-paper pattern". */
  source: string;
  official?: OfficialBankEntry;
  own?: CompQuestion;
  /** An AI-written solution whose final answer matched NTA's key (served separately). */
  checkedSolution: boolean;
}

// ---------- official JEE Main ----------
/** Chapter used when a question has no tag yet (coarse chapters of the earlier sorting). */
const COARSE_TO_FINE: Record<string, string> = {
  'phy-units': 'p-units', 'phy-kinematics': 'p-1d', 'phy-nlm': 'p-nlm', 'phy-wep': 'p-wpe', 'phy-rotation': 'p-rot', 'phy-gravitation': 'p-grav', 'phy-matter': 'p-fluids', 'phy-thermo': 'p-thermo', 'phy-shm-waves': 'p-shm', 'phy-electrostatics': 'p-estat', 'phy-current': 'p-current', 'phy-magnetism': 'p-mag', 'phy-emi-ac': 'p-emi', 'phy-optics': 'p-ray', 'phy-modern': 'p-atoms', 'phy-semi': 'p-semi', 'phy-other': 'p-exp',
  'chem-mole': 'c-mole', 'chem-atomic': 'c-atom', 'chem-periodic': 'c-periodic', 'chem-bonding': 'c-bonding', 'chem-thermo': 'c-thermo', 'chem-equilibrium': 'c-equil', 'chem-redox-electro': 'c-electro', 'chem-kinetics': 'c-kinetics', 'chem-solutions': 'c-solutions', 'chem-pblock': 'c-pblock2', 'chem-dfblock': 'c-dblock', 'chem-coordination': 'c-coord', 'chem-goc': 'c-goc', 'chem-organic': 'c-carbonyl', 'chem-biomolecules': 'c-bio', 'chem-practical': 'c-practical', 'chem-other': 'c-practical',
  'math-functions': 'm-functions', 'math-complex': 'm-complex', 'math-quadratic': 'm-quadratic', 'math-sequences': 'm-sequences', 'math-pnc': 'm-pnc', 'math-binomial': 'm-binomial', 'math-matrices': 'm-matrices', 'math-limits': 'm-cd', 'math-derivatives': 'm-aod', 'math-integration': 'm-def', 'math-de': 'm-de', 'math-coordinate': 'm-lines', 'math-vectors-3d': 'm-3d', 'math-probability': 'm-prob', 'math-trig': 'm-trig', 'math-other': 'm-basic',
};
const SUBJECT_OF = { Mathematics: 'maths', Physics: 'physics', Chemistry: 'chemistry' } as const;
const DIFF: Record<string, PyqDifficulty> = { e: 'easy', m: 'medium', t: 'tough' };

interface Tag {
  chapter: string;
  topic: number;
  difficulty: PyqDifficulty;
  formats: PyqFormat[];
  solution: boolean;
}
let tags: Map<string, Tag> | null = null;
function officialTags(): Map<string, Tag> {
  if (tags) return tags;
  tags = new Map();
  if (!OFFICIAL_QUESTION_TAGS) return tags;
  for (const line of OFFICIAL_QUESTION_TAGS.split('\n')) {
    const [qid, chapter, topic, d, mask, sol] = line.split(':');
    if (!qid || !chapter) continue;
    const m = parseInt(mask ?? '0', 36) || 0;
    const r = resolve(chapter, Number(topic));
    tags.set(qid, { chapter: r.chapter, topic: r.topic, difficulty: DIFF[d ?? 'm'] ?? 'medium', formats: OFFICIAL_TAG_FORMATS.filter((_, i) => m & (1 << i)), solution: sol === '1' });
  }
  return tags;
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
export function officialSourceLabel(e: OfficialBankEntry): string {
  const [y, m, d] = e.paper.date.split('-').map(Number);
  return `JEE Main ${y} (${d} ${MON[(m ?? 1) - 1]} · Shift ${e.paper.shift})`;
}

function officialItems(): PyqItem[] {
  return officialBank().map((e) => {
    const t = officialTags().get(e.question.ref.qid);
    const chapter = t && pyqChapter(t.chapter) ? t.chapter : (COARSE_TO_FINE[e.chapter] ?? 'p-exp');
    return {
      id: e.question.ref.qid,
      exam: 'jee-main' as const,
      subject: SUBJECT_OF[e.question.subject],
      chapter,
      topic: t && t.chapter === chapter ? t.topic : -1,
      difficulty: t?.difficulty ?? 'medium',
      formats: t?.formats ?? [],
      type: e.question.type,
      year: e.year,
      source: officialSourceLabel(e),
      official: e,
      checkedSolution: !!t?.solution,
    };
  });
}

// ---------- Learnivo's own practice questions ----------
let ownTags: Map<string, { chapter: string; topic: number }> | null = null;
function ownTag(id: string): { chapter: string; topic: number } | undefined {
  if (!ownTags) {
    ownTags = new Map();
    for (const line of PYQ_OWN_TAGS.split('\n')) {
      const [qid, chapter, topic] = line.split(':');
      if (qid && chapter) ownTags.set(qid, resolve(chapter, Number(topic)));
    }
  }
  return ownTags.get(id);
}
const OWN_DIFF: Record<string, PyqDifficulty> = { easy: 'easy', medium: 'medium', hard: 'tough' };

function ownItems(exam: PyqExamId): PyqItem[] {
  const out: PyqItem[] = [];
  for (const q of [...CONCEPT_BANK, ...BIO_BANK]) {
    const t = ownTag(q.id);
    const ch = t && pyqChapter(t.chapter);
    if (!ch || !(ch.exams.includes(exam) || ch.removedFrom?.includes(exam))) continue;
    out.push({
      id: `own:${q.id}`,
      exam,
      subject: ch.subject,
      chapter: ch.id,
      topic: t!.topic,
      difficulty: OWN_DIFF[q.difficulty ?? 'medium'] ?? 'medium',
      formats: [],
      type: q.kind === 'numeric' ? 'numeric' : 'mcq',
      year: null,
      source: 'Learnivo practice · past-paper pattern',
      own: q,
      checkedSolution: false,
    });
  }
  return out;
}

const cache = new Map<PyqExamId, PyqItem[]>();
/** Every question of an exam: official ones first (newest paper first), then Learnivo's own. */
export function pyqItems(exam: PyqExamId): PyqItem[] {
  let hit = cache.get(exam);
  if (!hit) cache.set(exam, (hit = [...(exam === 'jee-main' ? officialItems() : []), ...ownItems(exam)]));
  return hit;
}
export const pyqItem = (exam: PyqExamId, id: string): PyqItem | undefined => pyqItems(exam).find((q) => q.id === id);
/** True when an exam has official past-paper questions in the app (JEE Main today). */
export const pyqHasOfficial = (exam: PyqExamId): boolean => pyqItems(exam).some((q) => q.official);

// ---------- years ----------
export function pyqYears(exam: PyqExamId): number[] {
  return [...new Set(pyqItems(exam).flatMap((q) => (q.year ? [q.year] : [])))].sort((a, b) => b - a);
}

// ---------- chapter statistics ----------
export type ChapterStrength = 'not-started' | 'strong' | 'average' | 'weak' | 'too-few';
export type ChapterImportance = 'high-high' | 'high-low' | 'low-low' | 'low-high';
export const IMPORTANCE_LABEL: Record<ChapterImportance, string> = {
  'high-low': 'High output, low input',
  'high-high': 'High output, high input',
  'low-low': 'Low output, low input',
  'low-high': 'Low output, high input',
};
/** Attempts needed before a chapter is called strong, average or weak (never judged on a handful). */
export const STRENGTH_MIN_ATTEMPTS = 5;

export interface PyqChapterStat {
  chapter: PyqChapter;
  total: number;
  attempted: number;
  correct: number;
  /** Questions in the latest year with official papers, and the year before (null without years). */
  latest: { year: number; count: number; previous: number | null } | null;
  strength: ChapterStrength;
  importance: ChapterImportance;
  /** ISO time of the latest attempt in the chapter. */
  lastAt: string | null;
}

export function pyqStrength(attempted: number, correct: number): ChapterStrength {
  if (!attempted) return 'not-started';
  if (attempted < STRENGTH_MIN_ATTEMPTS) return 'too-few';
  const acc = correct / attempted;
  return acc >= 0.75 ? 'strong' : acc < 0.5 ? 'weak' : 'average';
}

export function pyqChapterStats(exam: PyqExamId, subject: PyqSubject, progress: Readonly<Record<string, PyqProgress>>): PyqChapterStat[] {
  const items = pyqItems(exam).filter((q) => q.subject === subject);
  const years = pyqYears(exam);
  const [y0, y1] = [years[0] ?? null, years[1] ?? null];
  const chapters = pyqChaptersFor(exam, subject);
  const counts = chapters.map((c) => items.filter((q) => q.chapter === c.id).length);
  const sorted = [...counts].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)] ?? 0;
  return chapters.map((c, i) => {
    const qs = items.filter((q) => q.chapter === c.id);
    let attempted = 0;
    let correct = 0;
    let lastAt: string | null = null;
    for (const q of qs) {
      const p = progress[q.id];
      if (p?.status) attempted++;
      if (p?.status === 'correct') correct++;
      if (p?.at && (!lastAt || p.at > lastAt)) lastAt = p.at;
    }
    const high = counts[i]! > median || (counts[i]! > 0 && counts[i] === median && median > 0);
    return {
      chapter: c,
      total: qs.length,
      attempted,
      correct,
      latest: y0 ? { year: y0, count: qs.filter((q) => q.year === y0).length, previous: y1 ? qs.filter((q) => q.year === y1).length : null } : null,
      strength: pyqStrength(attempted, correct),
      importance: high ? (c.effort >= 2 ? 'high-high' : 'high-low') : c.effort >= 2 ? 'low-high' : 'low-low',
      lastAt,
    };
  });
}

// ---------- chapter list filters ----------
export type ChapterSort = 'default' | 'az' | 'za' | 'importance-desc' | 'importance-asc';
export interface ChapterFilter {
  cls?: 11 | 12 | null;
  unit?: string | null;
  strength?: readonly Exclude<ChapterStrength, 'too-few'>[];
  syllabus?: 'current' | 'removed' | 'all';
  importance?: readonly ChapterImportance[];
  sort?: ChapterSort;
}
const IMPORTANCE_RANK: Record<ChapterImportance, number> = { 'high-low': 0, 'high-high': 1, 'low-low': 2, 'low-high': 3 };

export function filterChapters(stats: readonly PyqChapterStat[], exam: PyqExamId, f: ChapterFilter): PyqChapterStat[] {
  const syllabus = f.syllabus ?? 'all';
  const out = stats.filter((s) => {
    const c = s.chapter;
    if (f.cls && c.cls !== f.cls) return false;
    if (f.unit && c.unit !== f.unit) return false;
    if (syllabus === 'current' && !c.exams.includes(exam)) return false;
    if (syllabus === 'removed' && c.exams.includes(exam)) return false;
    if (f.strength?.length && !(f.strength as readonly string[]).includes(s.strength)) return false;
    if (f.importance?.length && !f.importance.includes(s.importance)) return false;
    return true;
  });
  switch (f.sort ?? 'default') {
    case 'az':
      return out.sort((a, b) => a.chapter.name.localeCompare(b.chapter.name));
    case 'za':
      return out.sort((a, b) => b.chapter.name.localeCompare(a.chapter.name));
    case 'importance-desc':
      return out.sort((a, b) => b.total - a.total || IMPORTANCE_RANK[a.importance] - IMPORTANCE_RANK[b.importance]);
    case 'importance-asc':
      return out.sort((a, b) => a.total - b.total);
    default:
      // Syllabus order, with chapters the exam has dropped listed last.
      return out.sort((a, b) => Number(!a.chapter.exams.includes(exam)) - Number(!b.chapter.exams.includes(exam)));
  }
}

// ---------- question list filters ----------
export type QuestionSort = 'year-new' | 'year-old' | 'practised-new' | 'practised-old';
export type QuestionStatus = 'correct' | 'incorrect' | 'unattempted';
export interface QuestionFilter {
  topic?: number | null;
  difficulty?: readonly PyqDifficulty[];
  type?: readonly ('mcq' | 'numeric')[];
  formats?: readonly PyqFormat[];
  status?: readonly QuestionStatus[];
  years?: readonly number[];
  hideAttempted?: boolean;
  bookmarked?: boolean;
  sort?: QuestionSort;
}

export function filterQuestions(items: readonly PyqItem[], progress: Readonly<Record<string, PyqProgress>>, f: QuestionFilter): PyqItem[] {
  const out = items.filter((q) => {
    const p = progress[q.id];
    if (f.topic != null && f.topic >= 0 && q.topic !== f.topic) return false;
    if (f.difficulty?.length && !f.difficulty.includes(q.difficulty)) return false;
    if (f.type?.length && !f.type.includes(q.type)) return false;
    if (f.formats?.length && !f.formats.some((x) => q.formats.includes(x))) return false;
    if (f.years?.length && (q.year == null || !f.years.includes(q.year))) return false;
    if (f.hideAttempted && p?.status) return false;
    if (f.bookmarked && !p?.bookmarked) return false;
    if (f.status?.length) {
      const s: QuestionStatus = p?.status ?? 'unattempted';
      if (!f.status.includes(s)) return false;
    }
    return true;
  });
  const at = (q: PyqItem) => progress[q.id]?.at ?? '';
  const yr = (q: PyqItem) => q.year ?? 0;
  const order = items.map((q) => q.id);
  const pos = (q: PyqItem) => order.indexOf(q.id);
  switch (f.sort ?? 'year-new') {
    case 'year-old':
      return out.sort((a, b) => (a.year ?? 9999) - (b.year ?? 9999) || pos(b) - pos(a));
    case 'practised-new':
      return out.sort((a, b) => at(b).localeCompare(at(a)));
    case 'practised-old':
      return out.sort((a, b) => (at(a) || '~').localeCompare(at(b) || '~'));
    default:
      return out.sort((a, b) => yr(b) - yr(a) || pos(a) - pos(b));
  }
}

/** How many of the given questions have each format, for the format chips. */
export function formatCounts(items: readonly PyqItem[]): { format: PyqFormat; count: number }[] {
  return OFFICIAL_TAG_FORMATS.map((format) => ({ format, count: items.filter((q) => q.formats.includes(format)).length })).filter((x) => x.count > 0).sort((a, b) => b.count - a.count);
}

/** Questions per topic of a chapter, and how many of them are "must do" (most asked). */
export function topicCounts(chapter: PyqChapter, items: readonly PyqItem[]): { topic: number; name: string; count: number; mustDo: boolean }[] {
  const rows = chapter.topics.map((name, topic) => ({ topic, name, count: items.filter((q) => q.chapter === chapter.id && q.topic === topic).length, mustDo: false }));
  const top = [...rows].filter((r) => r.count > 0).sort((a, b) => b.count - a.count);
  const cut = Math.max(1, Math.ceil(top.length / 3));
  for (const r of top.slice(0, cut)) if (r.count >= 3) r.mustDo = true;
  return rows;
}

// ---------- tests ----------
export type TestSource = 'all' | 'incorrect' | 'unattempted' | 'bookmarked';
export function testPool(items: readonly PyqItem[], progress: Readonly<Record<string, PyqProgress>>, source: TestSource, years?: readonly number[]): PyqItem[] {
  return items.filter((q) => {
    const p = progress[q.id];
    if (years?.length && (q.year == null || !years.includes(q.year))) return false;
    if (source === 'incorrect') return p?.status === 'incorrect';
    if (source === 'unattempted') return !p?.status;
    if (source === 'bookmarked') return !!p?.bookmarked;
    return true;
  });
}
/** Recommended minutes for a test: the exam's own pace (3 hours / its question count), at least 1 minute a question. */
export function recommendedMinutes(count: number, paper: { minutes: number; questions: number }): number {
  return Math.max(count, Math.round((count * paper.minutes) / paper.questions));
}
/** A random sample of the pool, never the same question twice. `random` is injectable for tests. */
export function pickTest(pool: readonly PyqItem[], count: number, random: () => number = Math.random): PyqItem[] {
  const a = [...pool];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a.slice(0, Math.max(0, count));
}

// ---------- analysis ----------
export interface AttemptWeek {
  label: string;
  start: string;
  attempted: number;
  correct: number;
  /** Average seconds per question, or null when no timed attempts. */
  secs: number | null;
}
/** Last four weeks (Mon–Sun, local time) of attempts, oldest first. */
export function attemptWeeks(progress: Readonly<Record<string, PyqProgress>>, ids: ReadonlySet<string> | null, now: Date = new Date(), difficulty?: (id: string) => PyqDifficulty | undefined, only?: PyqDifficulty): AttemptWeek[] {
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() - ((monday.getDay() + 6) % 7));
  const weeks: AttemptWeek[] = [];
  for (let w = 3; w >= 0; w--) {
    const start = new Date(monday);
    start.setDate(start.getDate() - 7 * w);
    const end = new Date(start);
    end.setDate(end.getDate() + 7);
    let attempted = 0;
    let correct = 0;
    let secs = 0;
    let timed = 0;
    for (const [id, p] of Object.entries(progress)) {
      if (!p.at || !p.status || (ids && !ids.has(id))) continue;
      if (only && difficulty?.(id) !== only) continue;
      const t = new Date(p.at);
      if (t < start || t >= end) continue;
      attempted++;
      if (p.status === 'correct') correct++;
      if (typeof p.secs === 'number') (secs += p.secs), timed++;
    }
    const last = new Date(end);
    last.setDate(last.getDate() - 1);
    weeks.push({ label: `${start.getDate()} ${MON[start.getMonth()]}–${last.getDate()} ${MON[last.getMonth()]}`, start: start.toISOString(), attempted, correct, secs: timed ? Math.round(secs / timed) : null });
  }
  return weeks;
}

// ---------- as quiz / exam questions ----------
/**
 * A bank question as an exam question, counted under its fine chapter in progress and Knowledge DNA.
 * Official ones keep NTA's id in `official`; Learnivo's keep their "own:" id, so both are recorded.
 */
export function pyqMockQuestion(item: PyqItem): MockQuestion {
  const ch = pyqChapter(item.chapter);
  const subjectName = ({ physics: 'Physics', chemistry: 'Chemistry', maths: 'Mathematics', zoology: 'Biology', botany: 'Biology' } as const)[item.subject];
  const name = ch?.name ?? 'Practice';
  const topic = { topicKey: topicKeyOf(subjectName, name), topicLabel: `${subjectName} · ${name}` };
  if (item.official) return { ...officialBankQuestion(item.official), ...topic };
  const q = item.own!;
  const { chapter: _c, source: _s, ...rest } = q;
  return { ...rest, id: item.id, sourceQuizId: '', ...topic };
}
