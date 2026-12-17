/**
 * "Try next": after a student finishes something, suggest up to two related features they have not
 * tried yet, so they discover the rest of the app one step at a time instead of all at once.
 * Suggestions for tools the student already uses, or that they dismissed, are never shown again.
 */
import type { Stage } from './audience';

/** Completion points that can suggest a next step. */
export type FeatureId = 'note_saved' | 'review_done' | 'visualized' | 'focus_done' | 'practice_done' | 'quiz_done' | 'mock_done';

export interface NextStep {
  /** Stable id (`feature/tool`), used to remember a dismissal. */
  id: string;
  /** Tool id, as counted by the device's tool usage (e.g. 'quiz', 'flashcards', 'visualize'). */
  tool: string;
  title: string;
  body: string;
  href: string;
}

export interface NextStepContext {
  stage: Stage;
  /** Tools the student has opened or used on this device. */
  tried: Iterable<string>;
  /** Suggestion ids the student dismissed. */
  dismissed?: Iterable<string>;
  /** Tools the screen already offers a button for, so the suggestion would repeat it. */
  exclude?: Iterable<string>;
  /** The note just saved (note_saved). */
  noteId?: string;
  /** Topic of what was just studied, used to prefill the next tool. */
  topic?: string;
}

export const MAX_NEXT_STEPS = 2;

type Candidate = Omit<NextStep, 'id'>;

const enc = encodeURIComponent;

/** Shortens a topic for a button title; whole words, at most `max` characters. */
export function shortTopic(topic: string | undefined, max = 48): string {
  const t = (topic ?? '').replace(/[#*_`>$[\]]/g, '').replace(/\s+/g, ' ').trim();
  if (t.length <= max) return t;
  const cut = t.lastIndexOf(' ', max - 1);
  return `${t.slice(0, cut > max / 2 ? cut : max - 1).trim()}…`;
}

function withTopic(path: string, topic: string, extra = ''): string {
  const params = [extra, topic ? `topic=${enc(topic)}` : ''].filter(Boolean).join('&');
  return params ? `${path}?${params}` : path;
}

function candidates(feature: FeatureId, ctx: NextStepContext): Candidate[] {
  const topic = shortTopic(ctx.topic);
  const quoted = topic ? ` on “${topic}”` : '';
  const entrance = ctx.stage === 'jee' || ctx.stage === 'neet';

  const quizTopic: Candidate = { tool: 'quiz', title: `Quiz yourself${quoted}`, body: 'A few questions with explanations, scored on your device.', href: withTopic('/create', topic, 'kinds=quiz') };
  const cardsTopic: Candidate = { tool: 'flashcards', title: `Make flashcards${quoted}`, body: 'Spaced repetition brings each card back just before you would forget it.', href: withTopic('/create', topic, 'kinds=flashcards') };
  const visualizeTopic: Candidate = { tool: 'visualize', title: topic ? `Visualize “${topic}”` : 'Visualize a topic', body: 'Steps, diagrams and a mind map, with real sources.', href: withTopic('/visualize', topic) };
  const practice: Candidate = { tool: 'practice', title: 'Practise PYQ questions', body: 'Past-paper pattern questions by chapter, checked at once.', href: '/practice' };
  const mock: Candidate = entrance
    ? { tool: 'mock', title: 'Take a timed mock', body: 'Full exam timing with +4/−1 marking, like the real paper.', href: '/practice?mock=1' }
    : { tool: 'mock', title: 'Take a timed mock', body: 'Exam conditions from your quizzes: a timer, negative marking and a topic breakdown.', href: '/mock' };
  const review: Candidate = { tool: 'flashcards', title: 'Review due cards', body: 'A few minutes of spaced revision keeps what you studied.', href: '/review' };
  const focus: Candidate = { tool: 'focus', title: 'Study with the focus timer', body: 'Timed sessions with short breaks. The minutes count towards your weekly goal.', href: '/focus' };
  const planner: Candidate = { tool: 'planner', title: 'Plan the rest of your week', body: 'Add deadlines; the Planner fits revision into your daily time.', href: '/planner' };
  const mistakes: Candidate = { tool: 'mistakes', title: 'Open your mistake book', body: 'Every question you got wrong, with the right answer, ready to practise again.', href: '/mistakes' };
  const formulas: Candidate = { tool: 'formulas', title: 'Open the formula sheet', body: 'Every formula from your notes on one page.', href: '/formulas' };
  const examPlan: Candidate = { tool: 'exam', title: 'Make an exam plan', body: 'Exam Rescue plans revision day by day up to the exam, within the hours you have.', href: '/exam' };

  switch (feature) {
    case 'note_saved':
      return ctx.noteId
        ? [
            { tool: 'quiz', title: 'Make a quiz from this note', body: 'Check what stuck with a few questions, scored on your device.', href: `/create?fromNote=${enc(ctx.noteId)}&kinds=quiz` },
            { tool: 'flashcards', title: 'Turn it into flashcards', body: 'Spaced repetition brings each card back just before you would forget it.', href: `/create?fromNote=${enc(ctx.noteId)}&kinds=flashcards` },
            visualizeTopic,
          ]
        : [quizTopic, cardsTopic, visualizeTopic];
    case 'review_done':
      return [visualizeTopic, focus, quizTopic];
    case 'visualized':
      return [entrance ? practice : quizTopic, cardsTopic, focus];
    case 'focus_done':
      return [review, planner, entrance ? practice : quizTopic];
    case 'practice_done':
      return [mock, formulas, review];
    case 'quiz_done':
      return [mistakes, mock, cardsTopic];
    case 'mock_done':
      return [mistakes, examPlan, review];
    default:
      return [];
  }
}

/** Up to two suggestions after `feature`, for tools the student has not tried and has not dismissed. */
export function nextSteps(feature: FeatureId, ctx: NextStepContext): NextStep[] {
  const tried = new Set(ctx.tried);
  const dismissed = new Set(ctx.dismissed ?? []);
  const exclude = new Set(ctx.exclude ?? []);
  const out: NextStep[] = [];
  for (const c of candidates(feature, ctx)) {
    const id = `${feature}/${c.tool}`;
    if (tried.has(c.tool) || exclude.has(c.tool) || dismissed.has(id) || out.some((o) => o.tool === c.tool)) continue;
    out.push({ ...c, id });
    if (out.length === MAX_NEXT_STEPS) break;
  }
  return out;
}
