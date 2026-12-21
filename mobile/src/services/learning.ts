/**
 * Local, deterministic learning engine glue: evidence for Knowledge DNA,
 * idempotent XP, study sessions, spaced repetition and missions.
 */
import {
  computeMastery,
  computeStreak,
  defaultWeeklyGoal,
  milestoneKey,
  reachedMilestones,
  weeklyGoalKey,
  weeklyProgress,
  dailyMissions,
  isDueOn,
  isTaskRepeat,
  nextOccurrence,
  localDateKey,
  missionsComplete,
  reviewCard,
  scoreQuiz,
  topicKeyOf,
  tryAward,
  type EvidenceSource,
  type Rating,
  type XpKind,
} from '@learnivo/shared';
import { noteActivity } from '@/services/measure';
import { localDateTime, remindersSupported, scheduleReminder } from '@/services/notifications';
import { getState, live } from '@/stores/db';
import type { Card, Deck, Quiz, QuizAttempt, ReviewEvent, StudySession, StudyTask } from '@/types/models';
import { nowIso, uuid } from '@/utils/ids';

export function todayKey(date = new Date()): string {
  return localDateKey(date, getState().profile.timeZone);
}

export function subjectName(subjectId?: string | null): string | null {
  if (!subjectId) return null;
  return getState().data.subjects[subjectId]?.name ?? null;
}

export function topicKeyFor(subjectId?: string | null, topicName?: string | null): string {
  const subject = subjectName(subjectId);
  if (subject) return topicKeyOf(subject, topicName ?? undefined);
  return topicKeyOf(topicName || 'General');
}

/** Returns the amount awarded (0 if duplicate or capped). */
export function awardXp(kind: XpKind, eventKey: string): number {
  const s = getState();
  const existing = live(s.data.xp).map((x) => ({ ...x, id: x.id }));
  const at = nowIso();
  const result = tryAward(existing, { id: uuid(), eventKey, kind, day: todayKey(), at });
  if (!result.awarded) return 0;
  const { id, ...rest } = result.event;
  s.create('xp', { ...rest, id });
  return result.event.amount;
}

/** Records one answer as Knowledge DNA evidence. Returns XP from any mastery milestone it reaches. */
export function recordEvidence(topicKey: string, correct: boolean, source: EvidenceSource, opts: { difficulty?: 1 | 2 | 3; hinted?: boolean } = {}): number {
  return recordEvidenceWithId(topicKey, correct, source, opts).xp;
}

function recordEvidenceWithId(topicKey: string, correct: boolean, source: EvidenceSource, opts: { difficulty?: 1 | 2 | 3; hinted?: boolean } = {}) {
  const rec = getState().create('evidence', { topicKey, correct, source, at: nowIso(), ...opts });
  return { id: rec.id, xp: checkMilestones(topicKey) };
}

/**
 * Mastery milestone XP (+75 at Proficient and again at Mastered), once per topic and level ever:
 * the event key has no date, so a topic that fades and recovers earns nothing twice.
 */
export function checkMilestones(topicKey: string): number {
  const result = computeMastery(topicKey, live(getState().data.evidence), new Date());
  return reachedMilestones(result).reduce((xp, level) => xp + awardXp('mastery_milestone', milestoneKey(topicKey, level)), 0);
}

/** Logs study time. Returns XP from the weekly goal if this session completes it. */
export function logSession(kind: StudySession['kind'], minutes: number): number {
  getState().create('sessions', { kind, minutes: Math.max(1, Math.round(minutes)), at: nowIso(), day: todayKey() });
  noteActivity(); // does nothing unless the student switched sharing on
  return checkWeeklyGoal();
}

export function weeklyGoalMinutes(profile = getState().profile): number {
  return profile.weeklyGoalMinutes ?? defaultWeeklyGoal(profile.dailyMinutes);
}

/** This week's progress; screens pass the sessions and profile they subscribed to (ADR-029). */
export function weekProgress(sessions: Record<string, StudySession> = getState().data.sessions, profile = getState().profile, today = todayKey()) {
  return weeklyProgress(live(sessions), weeklyGoalMinutes(profile), today);
}

/** +150 XP once per week (Monday to Sunday) when the study minutes reach the goal. */
export function checkWeeklyGoal(): number {
  const p = weekProgress();
  return p.met ? awardXp('weekly_goal', weeklyGoalKey(p.weekStart)) : 0;
}

export function completeQuiz(quiz: Quiz, answers: (number | null)[], durationSec: number) {
  const s = getState();
  const score = scoreQuiz(quiz.questions, answers);
  const attempt = s.create('attempts', { quizId: quiz.id, answers, correct: score.correct, total: score.total, percent: score.percent, at: nowIso(), durationSec, questionIds: quiz.questions.map((x) => x.id) });
  const key = topicKeyFor(quiz.subjectId, quiz.topicName ?? quiz.title);
  let xp = awardXp('quiz', `quiz:${attempt.id}`);
  if (score.percent >= 90) xp += awardXp('quiz_bonus', `quiz90:${attempt.id}`);
  quiz.questions.forEach((q, i) => {
    if (answers[i] === null || answers[i] === undefined) return;
    xp += recordEvidence(q.topicKey ?? key, score.perQuestion[i]!.correct, 'quiz', { difficulty: q.difficulty === 'easy' ? 1 : q.difficulty === 'hard' ? 3 : 2 });
  });
  xp += logSession('quiz', durationSec / 60);
  xp += checkMissionReward();
  return { attempt, score, xp };
}

export function reviewCardAction(card: Card, rating: Rating) {
  const s = getState();
  const now = new Date();
  const srs = reviewCard(card.srs, rating, now);
  s.update('cards', card.id, { srs });
  const review = s.create('reviews', { cardId: card.id, deckId: card.deckId, rating, at: now.toISOString(), intervalDays: srs.intervalDays });
  const deck = s.data.decks[card.deckId];
  const ev = recordEvidenceWithId(topicKeyFor(deck?.subjectId, deck?.topicName ?? deck?.title), rating !== 'again', 'flashcard', { difficulty: rating === 'hard' ? 3 : 2 });
  let xp = ev.xp;
  // Every 10 reviews in a day completes a "review set".
  const today = todayKey();
  const reviewsToday = live(s.data.reviews).filter((r) => localDateKey(new Date(r.at), s.profile.timeZone) === today).length + 1;
  let sessionId: string | null = null;
  if (reviewsToday % 10 === 0) {
    xp += awardXp('review_set', `reviewset:${today}:${reviewsToday / 10}`);
    const before = new Set(Object.keys(getState().data.sessions));
    xp += logSession('review', 10);
    sessionId = Object.keys(getState().data.sessions).find((id) => !before.has(id)) ?? null;
  }
  xp += checkMissionReward();
  return { srs, xp, undo: { cardId: card.id, srs: card.srs, reviewId: review.id, evidenceId: ev.id, sessionId } };
}

export type ReviewUndo = ReturnType<typeof reviewCardAction>['undo'];

/**
 * Undo the last rating (ADR-165): the card gets its previous schedule back and the review and its
 * evidence are removed. XP already earned stays; its event keys are once-only, so redoing the
 * review never earns it twice.
 */
export function undoReview(u: ReviewUndo) {
  const s = getState();
  s.update('cards', u.cardId, { srs: u.srs });
  s.remove('reviews', u.reviewId);
  s.remove('evidence', u.evidenceId);
  // The 10-minute "review set" session logged by this review, so redoing it doesn't log it twice.
  if (u.sessionId) s.remove('sessions', u.sessionId);
}

/** `timeAlreadyLogged`: the work was timed by the focus timer, so the task's estimate is not logged again. */
export function setTaskDone(task: StudyTask, done: boolean, opts: { timeAlreadyLogged?: boolean } = {}) {
  const s = getState();
  s.update('tasks', task.id, { done, doneAt: done ? nowIso() : null });
  if (!done) return 0;
  addNextRepeat(task);
  let xp = awardXp('session', `task:${task.id}`);
  xp += opts.timeAlreadyLogged ? checkWeeklyGoal() : logSession('task', task.estMinutes);
  xp += checkMissionReward();
  return xp;
}

/**
 * Repeating tasks (ADR-154): completing one adds the next copy once. Any earlier copy made from this
 * task, even one since deleted, counts, so un-ticking and ticking again never adds a second.
 * Returns the new copy's due date, or null.
 */
export function addNextRepeat(task: StudyTask, today = todayKey()): string | null {
  if (!isTaskRepeat(task.repeat) || !task.due) return null;
  const s = getState();
  if (Object.values(s.data.tasks).some((t) => t.repeatFrom === task.id)) return null;
  const due = nextOccurrence(task.due, task.repeat, today, task.repeatAnchor ?? undefined);
  if (!due) return null;
  const next = s.create('tasks', {
    title: task.title,
    subjectId: task.subjectId ?? null,
    due,
    dueTime: task.dueTime ?? null,
    estMinutes: task.estMinutes,
    priority: task.priority,
    kind: task.kind,
    done: false,
    reminderId: null,
    repeat: task.repeat,
    repeatAnchor: task.repeatAnchor ?? null,
    repeatFrom: task.id,
  });
  // The next copy keeps its reminder: the same lead time before the new due date.
  if (task.reminderId && remindersSupported) {
    const at = localDateTime(due, task.dueTime || '09:00');
    void scheduleReminder('Study reminder', task.title, new Date(at.getTime() - (task.dueTime ? 30 * 60_000 : 0))).then((reminderId) => {
      if (reminderId) getState().update('tasks', next.id, { reminderId });
    });
  }
  return due;
}

/**
 * Screens pass the data they subscribed to (the React Compiler memoizes on a function's arguments,
 * so a call that reads the store by itself would never update); other callers use the defaults.
 */
export function dueCards(now = new Date(), data: { cards: Record<string, Card>; decks: Record<string, Deck> } = getState().data, timeZone = getState().profile.timeZone): Card[] {
  const decks = data.decks;
  return live(data.cards).filter((c) => !c.suspended && decks[c.deckId] && !decks[c.deckId]!.deletedAt && isDueOn(c.srs, now, timeZone));
}

/** Cards due by the end of `day` (YYYY-MM-DD in the student's time zone); the same rule as isDueOn. */
export function dueCardsOn(day: string, data: { cards: Record<string, Card>; decks: Record<string, Deck> }, timeZone?: string): Card[] {
  return live(data.cards).filter((c) => !c.suspended && data.decks[c.deckId] && !data.decks[c.deckId]!.deletedAt && localDateKey(new Date(c.srs.due), timeZone) <= day);
}

export function todayActivity() {
  const s = getState();
  const tz = s.profile.timeZone;
  const today = todayKey();
  const onToday = (iso: string) => localDateKey(new Date(iso), tz) === today;
  return {
    cardsReviewed: live(s.data.reviews).filter((r) => onToday(r.at)).length,
    quizzesCompleted: live(s.data.attempts).filter((a) => onToday(a.at)).length,
    tasksCompleted: live(s.data.tasks).filter((t) => t.doneAt && onToday(t.doneAt)).length,
    tutorQuestions: live(s.data.messages).filter((m) => m.role === 'user' && onToday(m.createdAt)).length,
    practiceAnswers: live(s.data.evidence).filter((e) => e.source === 'practice' && onToday(e.at)).length,
  };
}

type ActivityData = { sessions: Record<string, StudySession>; reviews: Record<string, ReviewEvent>; attempts: Record<string, QuizAttempt> };

export function activeDays(data: ActivityData = getState().data, tz = getState().profile.timeZone): Set<string> {
  const days = new Set<string>();
  for (const x of live(data.sessions)) days.add(x.day);
  for (const r of live(data.reviews)) days.add(localDateKey(new Date(r.at), tz));
  for (const a of live(data.attempts)) days.add(localDateKey(new Date(a.at), tz));
  return days;
}

export function streak(data: ActivityData = getState().data, tz = getState().profile.timeZone) {
  return computeStreak(activeDays(data, tz), localDateKey(new Date(), tz));
}

export function currentMissions(weakTopic?: string | null, today = todayKey()) {
  const s = getState();
  return dailyMissions(
    {
      dueCards: dueCards().length,
      weakTopic: weakTopic ?? null,
      pendingTasksToday: live(s.data.tasks).filter((t) => !t.done && (!t.due || t.due <= today)).length,
      hasDecks: live(s.data.decks).length > 0,
      hasQuizzes: live(s.data.quizzes).length > 0,
    },
    todayActivity(),
  );
}

/** Awards the daily mission XP once per day when all missions are complete. */
export function checkMissionReward(): number {
  const missions = currentMissions();
  return missionsComplete(missions) ? awardXp('daily_mission', `mission:${todayKey()}`) : 0;
}
