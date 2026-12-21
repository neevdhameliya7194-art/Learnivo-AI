/**
 * JEE Main and NEET practice (ADR-273): chapter sets saved as ordinary quizzes and timed mocks run in
 * the mock-exam player, so scoring, explanations, Knowledge DNA and XP work as for every other quiz.
 */
import { COMP_SUBJECT_NAMES, topicKeyOf, COMP_MARK_SCALE, COMP_MOCK_PRESETS, COMP_NEGATIVE, compChapter, compMockQuestions, compSet, COMP_EXAMS, type CompExam, type CompMockPreset } from '@learnivo/shared';
import { getState, live } from '@/stores/db';
import type { MockExam } from '@/types/models';

export const examName = (exam: CompExam) => COMP_EXAMS.find((e) => e.id === exam)?.name ?? 'JEE Main';

/** Topic name all practice quizzes share, so the practice page can list them. */
export const practiceTopic = (exam: CompExam) => `${examName(exam)} practice`;

/**
 * Question type of a practice set. JEE Main also has numerical-value questions (type the number);
 * NEET is multiple-choice only, so anything but 'mcq' is ignored for NEET.
 */
export type CompQuestionType = 'mcq' | 'numeric' | 'mixed';

export function startCompPractice(opts: { exam: CompExam; chapters: string[]; count: number; seed?: number; type?: CompQuestionType }): string {
  const seed = opts.seed ?? Math.floor(Math.random() * 2 ** 31);
  const type = opts.exam === 'jee' ? (opts.type ?? 'mcq') : 'mcq';
  const numeric = type === 'numeric' ? 'only' : type === 'mixed';
  const questions = compSet({ chapters: opts.chapters, count: opts.count, seed, numeric }).map(({ chapter, source: _s, ...q }) => {
    // Each answer counts for its own chapter in Knowledge DNA, the same topics a mock uses.
    const ch = compChapter(chapter);
    return ch ? { ...q, topicKey: topicKeyOf(COMP_SUBJECT_NAMES[ch.subject], ch.name) } : q;
  });
  if (!questions.length) {
    throw new Error(type === 'numeric' ? 'Those chapters have no numerical-value questions yet. Pick another chapter or choose Multiple choice.' : 'No questions for those chapters yet. Pick another chapter.');
  }
  const names = opts.chapters.map((id) => compChapter(id)?.name ?? id);
  const title = `${examName(opts.exam)} · ${names.length > 2 ? `${names.slice(0, 2).join(', ')} +${names.length - 2}` : names.join(', ')}${type === 'numeric' ? ' · numerical' : type === 'mixed' ? ' · mixed' : ''}`;
  return getState().create('quizzes', { title, subjectId: null, topicName: practiceTopic(opts.exam), questions, origin: 'offline', sourceDocId: null }).id;
}

/** Starts a timed paper (+4 / −1 marking); an unfinished mock is returned instead of starting another. */
export function startCompMock(opts: { exam: CompExam; preset: CompMockPreset; seed?: number; now?: Date }): MockExam {
  const running = live(getState().data.mocks).find((m) => m.status === 'active');
  if (running) return running;
  const p = COMP_MOCK_PRESETS.find((x) => x.id === opts.preset) ?? COMP_MOCK_PRESETS[0];
  const questions = compMockQuestions(opts.exam, p.id, opts.seed ?? Math.floor(Math.random() * 2 ** 31));
  const now = opts.now ?? new Date();
  return getState().create('mocks', {
    title: `${examName(opts.exam)} mock · ${p.label} (${questions.length} questions)`,
    kind: 'quiz',
    cutoff: 50,
    quizIds: [],
    questions,
    minutes: p.minutes,
    negative: COMP_NEGATIVE,
    markScale: COMP_MARK_SCALE,
    startedAt: now.toISOString(),
    endsAt: new Date(now.getTime() + p.minutes * 60_000).toISOString(),
    answers: questions.map(() => null),
    flagged: questions.map(() => false),
    status: 'active',
    submittedAt: null,
    autoSubmitted: false,
    result: null,
  });
}
