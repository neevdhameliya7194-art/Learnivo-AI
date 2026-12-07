/**
 * Timed aptitude mocks with sectional cut-offs, as in campus placement tests.
 *
 * The paper is made on the device from the aptitude generators (aptitude.ts), section by
 * section, and played in the ordinary mock-exam player (mock.ts). A student clears the test
 * only by reaching the cut-off in every section, the way many recruiters screen. Cut-offs
 * here are practice settings chosen by the student, not any company's real numbers.
 */
import { APTITUDE_CATEGORIES, aptitudeQuestion, aptitudeRng, type AptitudeCategory } from './aptitude';
import { topicKeyOf } from './mastery';
import type { MockQuestion } from './mock';

export const APTITUDE_SECTIONS = ['Arithmetic', 'Money', 'Reasoning'] as const;
export type AptitudeSection = (typeof APTITUDE_SECTIONS)[number];

export const APTITUDE_MOCK_PRESETS = [
  { id: 'quick', label: 'Quick', perSection: 5, minutes: 20 },
  { id: 'standard', label: 'Standard', perSection: 10, minutes: 40 },
  { id: 'full', label: 'Full', perSection: 15, minutes: 60 },
] as const;
export type AptitudeMockPreset = (typeof APTITUDE_MOCK_PRESETS)[number]['id'];

export const CUTOFF_OPTIONS = [40, 50, 60, 70] as const;
export const DEFAULT_CUTOFF = 60;

export function sectionTopicKey(section: AptitudeSection): string {
  return topicKeyOf('Aptitude', section);
}

/**
 * `perSection` questions from each section, in section order (as in a real paper), cycling
 * through the section's topics in a seeded order. Prompts never repeat within a paper.
 */
export function aptitudeMockQuestions(seed: number, perSection: number): MockQuestion[] {
  const n = Math.max(1, Math.min(20, Math.floor(perSection)));
  const r = aptitudeRng(seed);
  const out: MockQuestion[] = [];
  const prompts = new Set<string>();
  for (const section of APTITUDE_SECTIONS) {
    const cats: AptitudeCategory[] = APTITUDE_CATEGORIES.filter((c) => c.group === section).map((c) => c.id);
    for (let i = cats.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      [cats[i], cats[j]] = [cats[j]!, cats[i]!];
    }
    let made = 0;
    for (let k = 0; made < n && k < n * 20; k++) {
      const q = aptitudeQuestion(cats[k % cats.length]!, seed + out.length * 31 + k * 7 + 1);
      if (prompts.has(q.prompt)) continue;
      prompts.add(q.prompt);
      const { category: _category, ...rest } = q;
      out.push({ ...rest, id: `${rest.id}-${out.length}`, sourceQuizId: '', topicKey: sectionTopicKey(section), topicLabel: `Aptitude · ${section}` });
      made++;
    }
  }
  return out;
}

export interface SectionResult {
  section: AptitudeSection;
  total: number;
  correct: number;
  wrong: number;
  skipped: number;
  /** After negative marking; can be below zero. */
  marks: number;
  /** marks / total as a percentage, floored at 0. */
  percent: number;
  cleared: boolean;
}

export interface CutoffResult {
  sections: SectionResult[];
  cutoff: number;
  /** True only when every section reaches the cut-off. */
  cleared: boolean;
  /** Sections below the cut-off, lowest first. */
  missed: AptitudeSection[];
}

export function sectionResults(questions: readonly MockQuestion[], answers: readonly (number | null | undefined)[], negative: number, cutoff: number): CutoffResult {
  const sections: SectionResult[] = [];
  for (const section of APTITUDE_SECTIONS) {
    const key = sectionTopicKey(section);
    let total = 0;
    let correct = 0;
    let wrong = 0;
    questions.forEach((q, i) => {
      if (q.topicKey !== key) return;
      total++;
      const a = answers[i];
      if (a === null || a === undefined || a < 0 || a >= q.options.length) return;
      if (a === q.answerIndex) correct++;
      else wrong++;
    });
    if (!total) continue;
    const marks = Math.round((correct - wrong * Math.max(0, negative)) * 100) / 100;
    const percent = Math.max(0, Math.round((marks / total) * 100));
    sections.push({ section, total, correct, wrong, skipped: total - correct - wrong, marks, percent, cleared: percent >= cutoff });
  }
  const missed = sections
    .filter((s) => !s.cleared)
    .sort((a, b) => a.percent - b.percent)
    .map((s) => s.section);
  return { sections, cutoff, cleared: sections.length > 0 && missed.length === 0, missed };
}
