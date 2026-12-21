/**
 * Who the student is (school class 8–12, JEE or NEET aspirant, or college) and what that changes:
 * starting subjects, goals, the level the AI pitches answers at, and which shortcuts Home shows first.
 * Home then learns from use: tools the student actually opens move to the front.
 */
export type Stage = 'school' | 'jee' | 'neet' | 'college';

export const STAGES: { id: Stage; label: string; desc: string }[] = [
  { id: 'school', label: 'School', desc: 'Class 8 to 12, board exams' },
  { id: 'jee', label: 'JEE prep', desc: 'Engineering entrance (JEE Main)' },
  { id: 'neet', label: 'NEET prep', desc: 'Medical entrance (NEET UG)' },
  { id: 'college', label: 'College', desc: 'Engineering, IT and other degrees' },
];

/** Profiles made before stages existed are college students (the app started with engineering colleges). */
export function stageOf(p: { stage?: string | null }): Stage {
  return p.stage === 'school' || p.stage === 'jee' || p.stage === 'neet' ? p.stage : 'college';
}

export function gradesFor(stage: Stage): string[] {
  if (stage === 'school') return ['8', '9', '10', '11', '12'];
  if (stage === 'jee' || stage === 'neet') return ['11', '12', 'Dropper'];
  return [];
}

export function gradeLabel(grade: string): string {
  return grade === 'Dropper' ? 'Dropper (after Class 12)' : `Class ${grade}`;
}

const COLLEGE = ['Data Structures & Algorithms', 'Operating Systems', 'DBMS', 'Computer Networks'];

/** Subjects ticked by default in onboarding. */
export function defaultSubjects(stage: Stage, grade: string): string[] {
  if (stage === 'jee') return ['Physics', 'Chemistry', 'Mathematics'];
  if (stage === 'neet') return ['Physics', 'Chemistry', 'Biology'];
  if (stage === 'school') {
    const g = Number(grade);
    if (g >= 11) return ['Physics', 'Chemistry', 'Mathematics', 'English'];
    return ['Mathematics', 'Science', 'English', 'Social Science'];
  }
  return COLLEGE;
}

/** Extra subjects offered as one-tap chips for the stage. */
export function subjectChoices(stage: Stage, grade: string): string[] {
  if (stage === 'college') return [];
  const g = Number(grade);
  if (stage === 'school' && g > 0 && g <= 10) return ['Mathematics', 'Science', 'English', 'Social Science', 'Hindi', 'Sanskrit', 'Computer Applications', 'Information Technology'];
  return ['Physics', 'Chemistry', 'Mathematics', 'Biology', 'English', 'Computer Science', 'Physical Education', 'Economics'];
}

export interface Goal {
  id: string;
  label: string;
  desc: string;
}

/** Goals offered in onboarding; ids are shared across stages so Home and suggestions can follow them. */
export function goalsFor(stage: Stage): Goal[] {
  const understand = { id: 'concepts', label: 'Understand deeply', desc: 'Guided hints that make ideas click' };
  if (stage === 'school')
    return [
      { id: 'exams', label: 'Score well in exams', desc: 'School tests and board exams, with revision plans' },
      understand,
      { id: 'homework', label: 'Homework help', desc: 'Step-by-step hints, not just answers' },
      { id: 'entrance', label: 'Start JEE or NEET early', desc: 'Foundation practice for entrance exams' },
    ];
  if (stage === 'jee' || stage === 'neet')
    return [
      { id: 'pyq', label: 'Practise past-paper patterns', desc: 'Most-asked chapters, timed mocks' },
      understand,
      { id: 'exams', label: 'Boards too', desc: 'Keep Class 11–12 board exams on track' },
      { id: 'revision', label: 'Revise fast', desc: 'Flashcards and spaced revision' },
    ];
  return [
    { id: 'exams', label: 'Ace my exams', desc: 'Revision plans, mocks and past-paper practice' },
    understand,
    { id: 'coding', label: 'Code better', desc: 'Explain, debug and test my programs' },
    { id: 'placements', label: 'Crack placements', desc: 'DSA, aptitude and interview practice' },
  ];
}

/**
 * The student's level as sent to the AI (the API's existing `branch` and `year` fields), so answers are
 * pitched right: a Class 8 student gets simpler language than a JEE aspirant.
 */
export function aiContext(p: { stage?: string | null; grade?: string | null; branch: string; year: string }): { branch?: string; year?: string } {
  const stage = stageOf(p);
  // Kept short: the API allows 80 characters.
  const g = p.grade === 'Dropper' ? ', dropper' : p.grade ? `, Class ${p.grade}` : '';
  if (stage === 'school') return { branch: `School student${g} (explain at that level, NCERT style)` };
  if (stage === 'jee') return { branch: `JEE Main aspirant${g} (NCERT 11–12 level, exam-focused)` };
  if (stage === 'neet') return { branch: `NEET UG aspirant${g} (NCERT 11–12 level, exam-focused)` };
  return { branch: p.branch || undefined, year: p.year || undefined };
}

/** Tools Home can show as shortcuts, in the stage's default order. */
export type ShortcutId = 'board' | 'decks' | 'practice' | 'visualize' | 'import' | 'focus' | 'flashcards' | 'quiz' | 'formulas' | 'mock' | 'placement' | 'code' | 'scan' | 'pyq';

const ORDER: Record<Stage, ShortcutId[]> = {
  school: ['board', 'visualize', 'scan', 'quiz', 'flashcards', 'decks', 'focus', 'formulas', 'import'],
  jee: ['pyq', 'practice', 'mock', 'visualize', 'formulas', 'flashcards', 'focus', 'scan'],
  neet: ['pyq', 'practice', 'mock', 'visualize', 'flashcards', 'formulas', 'focus', 'scan'],
  college: ['import', 'visualize', 'focus', 'code', 'placement', 'quiz', 'flashcards'],
};

/**
 * Home shortcuts: tools opened at least twice in the last weeks come first (most used first),
 * then the stage's defaults. Always `count` items, no repeats.
 */
export function pickShortcuts(stage: Stage, usage: Partial<Record<string, number>>, count = 3): ShortcutId[] {
  const base = ORDER[stage];
  const used = base.filter((id) => (usage[id] ?? 0) >= 2).sort((a, b) => (usage[b] ?? 0) - (usage[a] ?? 0) || base.indexOf(a) - base.indexOf(b));
  return [...new Set([...used, ...base])].slice(0, count);
}
