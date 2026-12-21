/**
 * Calm first days (progressive disclosure): how much of the app to show, decided from what the
 * student has actually done on this device. A brand-new student sees the ask box, a short starting
 * guide (or one "Do this first" card) and three shortcuts; streaks, levels, missions and the full
 * tool list appear once they have studied a little. Nothing is ever removed: "Show everything"
 * opens it all at once, and search in All tools always finds every tool.
 */
import type { Stage } from './audience';

export type ExperienceLevel = 'new' | 'settling' | 'regular';

/** Completed activities at which each level starts: 0–2 is new, 3–9 settling, 10 or more regular. */
export const EXPERIENCE_STEPS = { settling: 3, regular: 10 } as const;

export interface ActivityInput {
  /**
   * Study sessions the student finished (a tutor answer, quiz, review set, practice set, focus session,
   * generated notes, mock…). Every finished activity logs one. Labelled sample content is not counted.
   */
  sessions: number;
  /** Notes the student wrote by hand (saving a note does not log a session). */
  ownNotes: number;
}

const count = (n: number) => (Number.isFinite(n) && n > 0 ? Math.floor(n) : 0);

export function activityCount(a: ActivityInput): number {
  return count(a.sessions) + count(a.ownNotes);
}

export function experienceLevel(activities: number): ExperienceLevel {
  const n = count(activities);
  if (n >= EXPERIENCE_STEPS.regular) return 'regular';
  if (n >= EXPERIENCE_STEPS.settling) return 'settling';
  return 'new';
}

export interface Disclosure {
  /** Home: level ring, streak and due-card tiles. */
  stats: boolean;
  /** Home: daily mission and the "Up next" card. */
  mission: boolean;
  /** Home: the gentle "More appears here as you study" line with its "Show everything" button. */
  calmNote: boolean;
  /** All tools opens on "Start here" with the other tools folded away behind "Show all tools". */
  toolsFolded: boolean;
  /** The starting guide may appear on Home (until the student finishes or skips it). */
  guide: boolean;
}

export interface DisclosureOptions {
  /** The student tapped "Show everything" on this device. */
  showAll?: boolean;
  /** The student's own choice in All tools (true = expanded, false = folded); null/undefined = default. */
  toolsExpanded?: boolean | null;
}

export function disclosure(level: ExperienceLevel, opts: DisclosureOptions = {}): Disclosure {
  const showAll = !!opts.showAll;
  const isNew = level === 'new' && !showAll;
  const foldedByDefault = level !== 'regular' && !showAll;
  return {
    stats: !isNew,
    mission: !isNew,
    calmNote: isNew,
    toolsFolded: opts.toolsExpanded === true ? false : opts.toolsExpanded === false ? true : foldedByDefault,
    // A regular student has found their way around; the guide can still be replayed from Help & about.
    guide: level !== 'regular',
  };
}

/** Tools in All tools' "Start here" group, most useful first. Ids match the `id` of entries in the tools list. */
export type EssentialToolId = 'tutor' | 'pyq' | 'board' | 'pdf' | 'studyPack' | 'quiz' | 'flashcards' | 'visualize' | 'practice' | 'formulas' | 'focus' | 'scan' | 'code';

const ESSENTIALS: Record<Stage, EssentialToolId[]> = {
  // 'board' (board-exam prep) is listed first for school students and is shown only when the tool exists.
  school: ['tutor', 'board', 'visualize', 'scan', 'quiz', 'flashcards', 'focus'],
  jee: ['tutor', 'pyq', 'practice', 'visualize', 'formulas', 'flashcards', 'focus', 'scan'],
  neet: ['tutor', 'pyq', 'practice', 'visualize', 'flashcards', 'formulas', 'focus', 'scan'],
  college: ['tutor', 'pdf', 'studyPack', 'flashcards', 'visualize', 'code', 'focus'],
};

/**
 * "Start here" tools for the stage: the first `count` of the stage's list that exist in `available`
 * (when given), so a tool that is not built yet never leaves a gap.
 */
export function essentialTools(stage: Stage, available?: readonly string[], count = 6): EssentialToolId[] {
  const list = available ? ESSENTIALS[stage].filter((id) => available.includes(id)) : ESSENTIALS[stage];
  return list.slice(0, count);
}

export interface GuideStep {
  id: string;
  title: string;
  body: string;
  /** Optional "Try it" button. */
  action?: { label: string; href: string };
}

/** The stage's key tool: what a new student of that type gets most from first. */
function keyStep(stage: Stage): GuideStep {
  if (stage === 'jee' || stage === 'neet')
    return {
      id: 'practice',
      title: 'Practise past-paper questions',
      body: `${stage === 'jee' ? 'JEE' : 'NEET'} PYQ-pattern questions by chapter, with the most-asked chapters marked. A set of 10 takes about 15 minutes.`,
      action: { label: 'Open PYQ practice', href: '/practice' },
    };
  if (stage === 'school')
    return {
      id: 'board',
      title: 'Prepare for your exams',
      body: 'NCERT-style practice for your class, chapter by chapter, and timed board-style papers you can mark yourself.',
      action: { label: 'Open board prep', href: '/board' },
    };
  return {
    id: 'import',
    title: 'Bring your own chapter',
    body: 'Import a PDF or paste your notes. Ask questions with page citations, and make notes, quizzes and flashcards from it.',
    action: { label: 'Import a PDF', href: '/import' },
  };
}

/** The four-step starting guide shown on Home the first time (per device). */
export function guideSteps(stage: Stage): GuideStep[] {
  return [
    {
      id: 'ask',
      title: 'Ask anything',
      body: 'Type a question in the box above. The AI Tutor answers step by step, or gives one hint at a time if you prefer.',
      action: { label: 'Open AI Tutor', href: '/tutor' },
    },
    {
      id: 'study',
      title: 'Your study space',
      body: 'The Study tab keeps your notes, documents and flashcards together. Everything you save works offline.',
      action: { label: 'Open Study', href: '/study' },
    },
    keyStep(stage),
    {
      id: 'plan',
      title: 'Plan your days',
      body: 'Add deadlines and exam dates in the Planner. It fits revision into the time you have each day.',
      action: { label: 'Open Planner', href: '/planner' },
    },
  ];
}

export interface FirstStep {
  title: string;
  body: string;
  label: string;
  href: string;
}

/** The single "Do this first" card a new student sees on Home once the guide is done. */
export function firstStep(stage: Stage): FirstStep {
  if (stage === 'jee' || stage === 'neet')
    return { title: 'Do this first: 10 PYQ questions', body: 'Pick one chapter and answer a short set. Your answers show what to revise next.', label: 'Start practice', href: '/practice' };
  if (stage === 'school')
    return { title: 'Do this first: see a topic explained', body: 'Type a topic from this week’s class, like photosynthesis or linear equations, and see it step by step.', label: 'Open Visualize', href: '/visualize' };
  return { title: 'Do this first: import one chapter', body: 'Add a chapter PDF or paste your notes. Learnivo turns it into notes, a quiz and flashcards, linked to your subject.', label: 'Import material', href: '/import' };
}
