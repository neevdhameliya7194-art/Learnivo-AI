/**
 * Daily Learning Missions: three short, adaptive active-recall goals chosen
 * deterministically from the student's state. Completion is measured from
 * today's activity counts. No coercive mechanics: missing a mission has no penalty.
 */

export interface MissionState {
  dueCards: number;
  weakTopic?: string | null;
  pendingTasksToday: number;
  hasDecks: boolean;
  hasQuizzes: boolean;
}

export interface TodayActivity {
  cardsReviewed: number;
  quizzesCompleted: number;
  tasksCompleted: number;
  tutorQuestions: number;
  /** Lab practice questions answered today. */
  practiceAnswers?: number;
}

export interface Mission {
  id: 'review' | 'quiz' | 'task' | 'practice' | 'ask';
  title: string;
  target: number;
  progress: number;
  done: boolean;
  route: string;
}

export function dailyMissions(state: MissionState, today: TodayActivity): Mission[] {
  const out: Mission[] = [];
  const mk = (id: Mission['id'], title: string, target: number, progress: number, route: string): Mission => ({
    id,
    title,
    target,
    progress: Math.min(progress, target),
    done: progress >= target,
    route,
  });
  if (state.hasDecks) {
    const target = Math.max(5, Math.min(20, state.dueCards || 5));
    out.push(mk('review', `Review ${target} flashcards`, target, today.cardsReviewed, '/study/review'));
  }
  if (state.hasQuizzes || state.weakTopic) {
    out.push(mk('quiz', state.weakTopic ? `Take a quiz on ${state.weakTopic}` : 'Complete one quiz', 1, today.quizzesCompleted, '/study?tab=quizzes'));
  }
  if (state.pendingTasksToday > 0) out.push(mk('task', 'Finish one planned task', 1, today.tasksCompleted, '/planner'));
  // Fillers when the student has little set up yet: problem-solving first, then a concept question.
  if (out.length < 3) out.push(mk('practice', 'Solve 3 lab practice questions', 3, today.practiceAnswers ?? 0, '/lab/practice'));
  if (out.length < 3) out.push(mk('ask', 'Ask the tutor one concept question', 1, today.tutorQuestions, '/tutor'));
  return out.slice(0, 3);
}

export function missionsComplete(missions: Mission[]): boolean {
  return missions.length > 0 && missions.every((m) => m.done);
}
