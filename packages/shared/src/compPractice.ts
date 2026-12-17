/**
 * Builds JEE Main / NEET practice sets and timed mocks from the offline bank: written PYQ-pattern
 * questions (biology, chemistry and physics concepts) plus generated numericals. No AI, no internet;
 * the same seed always gives the same paper.
 */
import { aptitudeRng } from './aptitude';
import { BIO_BANK } from './compBankBio';
import { CONCEPT_BANK } from './compBankConcepts';
import { COMP_GEN_CHAPTERS, compGenerated } from './compGen';
import { COMP_CHAPTERS, COMP_SUBJECT_NAMES, compChapter, compChapters, type CompExam, type CompQuestion, type CompSubject } from './competitive';
import { topicKeyOf } from './mastery';
import type { MockQuestion } from './mock';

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
 */
export function compSet(opts: { chapters: readonly string[]; count: number; seed: number }): CompQuestion[] {
  const r = aptitudeRng(opts.seed);
  const chapters = opts.chapters.filter((id) => compChapter(id));
  const queues = new Map(chapters.map((id) => [id, shuffle(WRITTEN.filter((q) => q.chapter === id), r)]));
  const out: CompQuestion[] = [];
  const seen = new Set<string>();
  let genTries = 0;
  for (let round = 0; out.length < opts.count && round < opts.count * 4; round++) {
    let added = false;
    for (const id of shuffle([...chapters], r)) {
      if (out.length >= opts.count) break;
      const q = queues.get(id)?.shift() ?? (COMP_GEN_CHAPTERS.includes(id) ? compGenerated(id, opts.seed + 7919 * ++genTries) : null);
      if (!q || seen.has(q.prompt)) continue;
      seen.add(q.prompt);
      out.push({ ...q, id: `${q.id}~${out.length}` });
      added = true;
    }
    if (!added && !chapters.some((id) => COMP_GEN_CHAPTERS.includes(id))) break;
  }
  return out;
}

/** The often-asked chapters of an exam (used when the student picks none). */
export function oftenAsked(exam: CompExam, subject?: CompSubject): string[] {
  return compChapters(exam, subject)
    .filter((c) => c.often)
    .map((c) => c.id);
}

export const COMP_MOCK_PRESETS = [
  { id: 'quick', label: 'Quick test', minutes: 45, perSubject: { physics: 10, chemistry: 10, maths: 10, biology: 10 } },
  { id: 'half', label: 'Half paper', minutes: 90, perSubject: { physics: 15, chemistry: 15, maths: 15, biology: 30 } },
  { id: 'full', label: 'Full pattern', minutes: 180, perSubject: { physics: 25, chemistry: 25, maths: 25, biology: 90 } },
] as const;
export type CompMockPreset = (typeof COMP_MOCK_PRESETS)[number]['id'];

/** JEE Main and NEET both give +4 for a right answer and −1 for a wrong one: a quarter of a mark. */
export const COMP_NEGATIVE = 0.25;

/**
 * A timed paper in exam order (Physics, Chemistry, then Mathematics or Biology), each subject spread
 * over all of its chapters with often-asked chapters drawn twice as often. NEET's Biology section is
 * twice the size of Physics, as in the real paper.
 */
export function compMockQuestions(exam: CompExam, preset: CompMockPreset, seed: number): MockQuestion[] {
  const p = COMP_MOCK_PRESETS.find((x) => x.id === preset) ?? COMP_MOCK_PRESETS[0];
  const subjects: CompSubject[] = exam === 'jee' ? ['physics', 'chemistry', 'maths'] : ['physics', 'chemistry', 'biology'];
  const out: MockQuestion[] = [];
  subjects.forEach((subject, si) => {
    const weighted = compChapters(exam, subject).flatMap((c) => (c.often ? [c.id, c.id] : [c.id]));
    const qs = compSet({ chapters: weighted, count: p.perSubject[subject], seed: seed + si * 104729 });
    for (const q of qs) {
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
