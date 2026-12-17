/**
 * Builds JEE Main / NEET practice sets and timed mocks from the offline bank: written PYQ-pattern
 * questions (biology, chemistry and physics concepts) plus generated numericals. No AI, no internet;
 * the same seed always gives the same paper.
 */
import { aptitudeRng } from './aptitude';
import { BIO_BANK } from './compBankBio';
import { CONCEPT_BANK } from './compBankConcepts';
import { COMP_GEN_CHAPTERS, compGenerated, compNumericChapters } from './compGen';
import { COMP_CHAPTERS, COMP_SUBJECT_NAMES, compChapter, compChapters, type CompExam, type CompQuestion, type CompSubject } from './competitive';
import { topicKeyOf } from './mastery';
import type { MockQuestion } from './mock';

/** Chapters that can give numerical-value (typed answer) questions; re-exported for the app. */
export { compNumericChapters };

const WRITTEN: readonly CompQuestion[] = [...BIO_BANK, ...CONCEPT_BANK];

/** How many questions a chapter can offer: its written ones, or "unlimited" when it also has a generator. */
export function compChapterStock(chapterId: string): { written: number; generated: boolean } {
  return { written: WRITTEN.filter((q) => q.chapter === chapterId).length, generated: COMP_GEN_CHAPTERS.includes(chapterId) };
}

function shuffle<T>(xs: T[], r: () => number): T[] {
  for (let i = xs.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [xs[i], xs[j]] = [xs[j]!, xs[i]!];
  }
  return xs;
}

/**
 * `count` questions drawn round-robin from `chapters` (written questions first, in a seeded order, then
 * generated numericals). Prompts never repeat within a set. Fewer come back only if the chapters run out.
 *
 * `numeric` (JEE numerical-value questions, typed answers):
 * - missing or false: multiple-choice only, exactly as before;
 * - 'only': numerical-value questions only, from the chosen chapters that have a numerical template;
 * - true: mixed, about one in five numerical (the JEE Main ratio, 5 of 25 per subject), placed evenly
 *   through the set; multiple-choice questions fill any shortfall.
 */
export function compSet(opts: { chapters: readonly string[]; count: number; seed: number; numeric?: boolean | 'only' }): CompQuestion[] {
  if (opts.numeric === 'only') return numericSet(opts.chapters, opts.count, opts.seed, new Set());
  if (opts.numeric !== true) return mcqSet(opts.chapters, opts.count, opts.seed, new Set());
  const canNumeric = opts.chapters.some((id) => compNumericChapters().includes(id));
  const want = canNumeric && opts.count >= 2 ? Math.max(1, Math.round(opts.count / 5)) : 0;
  const num = numericSet(opts.chapters, want, opts.seed + 15485863, new Set());
  const mcq = mcqSet(opts.chapters, opts.count - num.length, opts.seed, new Set(num.map((q) => q.prompt)));
  // Spread the numerical questions evenly: one after every `gap` multiple-choice questions.
  const out: CompQuestion[] = [];
  const gap = num.length ? Math.max(1, Math.floor(mcq.length / num.length)) : 0;
  let n = 0;
  mcq.forEach((q, i) => {
    out.push(q);
    if (gap && n < num.length && (i + 1) % gap === 0) out.push(num[n++]!);
  });
  while (n < num.length) out.push(num[n++]!);
  return out;
}

function mcqSet(chapterIds: readonly string[], count: number, seed: number, exclude: ReadonlySet<string>): CompQuestion[] {
  const r = aptitudeRng(seed);
  const chapters = chapterIds.filter((id) => compChapter(id));
  const queues = new Map(chapters.map((id) => [id, shuffle(WRITTEN.filter((q) => q.chapter === id), r)]));
  const out: CompQuestion[] = [];
  const seen = new Set<string>(exclude);
  let genTries = 0;
  for (let round = 0; out.length < count && round < count * 4; round++) {
    let added = false;
    for (const id of shuffle([...chapters], r)) {
      if (out.length >= count) break;
      const q = queues.get(id)?.shift() ?? (COMP_GEN_CHAPTERS.includes(id) ? compGenerated(id, seed + 7919 * ++genTries) : null);
      if (!q || seen.has(q.prompt)) continue;
      seen.add(q.prompt);
      out.push({ ...q, id: `${q.id}~${out.length}` });
      added = true;
    }
    if (!added && !chapters.some((id) => COMP_GEN_CHAPTERS.includes(id))) break;
  }
  return out;
}

function numericSet(chapterIds: readonly string[], count: number, seed: number, exclude: ReadonlySet<string>): CompQuestion[] {
  const r = aptitudeRng(seed);
  const numeric = compNumericChapters();
  const chapters = chapterIds.filter((id) => compChapter(id) && numeric.includes(id));
  const out: CompQuestion[] = [];
  const seen = new Set<string>(exclude);
  let tries = 0;
  for (let round = 0; out.length < count && chapters.length && round < count * 4; round++) {
    for (const id of shuffle([...chapters], r)) {
      if (out.length >= count) break;
      const q = compGenerated(id, seed + 7919 * ++tries, { kind: 'numeric' });
      if (!q || seen.has(q.prompt)) continue;
      seen.add(q.prompt);
      out.push({ ...q, id: `${q.id}~${out.length}` });
    }
  }
  return out;
}

/** The often-asked chapters of an exam (used when the student picks none). */
export function oftenAsked(exam: CompExam, subject?: CompSubject): string[] {
  return compChapters(exam, subject)
    .filter((c) => c.often)
    .map((c) => c.id);
}

/**
 * `perSubject` is the number of questions per subject; for JEE, `jeeNumeric` of them are
 * numerical-value questions (JEE Main: 20 MCQs + 5 numerical per subject; smaller papers scaled).
 */
export const COMP_MOCK_PRESETS = [
  { id: 'quick', label: 'Quick test', minutes: 45, perSubject: { physics: 10, chemistry: 10, maths: 10, biology: 10 }, jeeNumeric: 2 },
  { id: 'half', label: 'Half paper', minutes: 90, perSubject: { physics: 15, chemistry: 15, maths: 15, biology: 30 }, jeeNumeric: 3 },
  { id: 'full', label: 'Full pattern', minutes: 180, perSubject: { physics: 25, chemistry: 25, maths: 25, biology: 90 }, jeeNumeric: 5 },
] as const;
export type CompMockPreset = (typeof COMP_MOCK_PRESETS)[number]['id'];

/** JEE Main and NEET both give +4 for a right answer and −1 for a wrong one: a quarter of a mark. */
export const COMP_NEGATIVE = 0.25;
/**
 * Marks for a right answer on the real JEE Main / NEET paper. Mocks are scored in 1-mark units
 * (right +1, wrong −COMP_NEGATIVE); the results screen multiplies by this to show +4 / −1 marks.
 */
export const COMP_MARK_SCALE = 4;

/**
 * A timed paper in exam order (Physics, Chemistry, then Mathematics or Biology), each subject spread
 * over all of its chapters with often-asked chapters drawn twice as often. NEET's Biology section is
 * twice the size of Physics, as in the real paper. JEE subjects end with their numerical-value
 * section (Section B); NEET stays multiple-choice only.
 */
export function compMockQuestions(exam: CompExam, preset: CompMockPreset, seed: number): MockQuestion[] {
  const p = COMP_MOCK_PRESETS.find((x) => x.id === preset) ?? COMP_MOCK_PRESETS[0];
  const subjects: CompSubject[] = exam === 'jee' ? ['physics', 'chemistry', 'maths'] : ['physics', 'chemistry', 'biology'];
  const out: MockQuestion[] = [];
  subjects.forEach((subject, si) => {
    const weighted = compChapters(exam, subject).flatMap((c) => (c.often ? [c.id, c.id] : [c.id]));
    const total = p.perSubject[subject];
    const numeric = exam === 'jee' ? Math.min(p.jeeNumeric, total) : 0;
    const mcq = compSet({ chapters: weighted, count: total - numeric, seed: seed + si * 104729 });
    const num = numeric ? numericSet(weighted, numeric, seed + si * 104729 + 15485863, new Set(mcq.map((q) => q.prompt))) : [];
    for (const q of [...mcq, ...num]) {
      const ch = compChapter(q.chapter)!;
      const name = COMP_SUBJECT_NAMES[subject];
      const { chapter: _c, source: _s, ...rest } = q;
      out.push({ ...rest, id: `${rest.id}-${out.length}`, sourceQuizId: '', topicKey: topicKeyOf(name, ch.name), topicLabel: `${name} · ${ch.name}` });
    }
  });
  return out;
}

/** Every chapter id used by the bank exists in the chapter map (checked by tests). */
export function compBankChapters(): string[] {
  return [...new Set([...WRITTEN.map((q) => q.chapter), ...COMP_GEN_CHAPTERS])].filter((id) => COMP_CHAPTERS.some((c) => c.id === id));
}

/** Topic label of a chapter in comp mocks: "Physics · Kinematics". */
export const compTopicLabel = (chapterId: string): string | null => {
  const ch = compChapter(chapterId);
  return ch ? `${COMP_SUBJECT_NAMES[ch.subject]} · ${ch.name}` : null;
};

/** The chapter id behind a JEE/NEET mock question's topic label, or null for any other label. */
export function compChapterForTopic(topicLabel: string): string | null {
  return COMP_CHAPTERS.find((c) => compTopicLabel(c.id) === topicLabel)?.id ?? null;
}
