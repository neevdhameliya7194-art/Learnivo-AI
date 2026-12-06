/**
 * Local, deterministic learning engine glue: evidence for Knowledge DNA,
 * idempotent XP, study sessions, spaced repetition and missions.
 */
import {
  computeStreak,
  dailyMissions,
  isDueOn,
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
import { getState, live } from '@/stores/db';
import type { Card, Quiz, StudySession, StudyTask } from '@/types/models';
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

export function recordEvidence(topicKey: string, correct: boolean, source: EvidenceSource, opts: { difficulty?: 1 | 2 | 3; hinted?: boolean } = {}) {
  getState().create('evidence', { topicKey, correct, source, at: nowIso(), ...opts });
}

export function logSession(kind: StudySession['kind'], minutes: number) {
  getState().create('sessions', { kind, minutes: Math.max(1, Math.round(minutes)), at: nowIso(), day: todayKey() });
}

export function completeQuiz(quiz: Quiz, answers: (number | null)[], durationSec: number) {
  const s = getState();
  const score = scoreQuiz(quiz.questions, answers);
  const attempt = s.create('attempts', { quizId: quiz.id, answers, correct: score.correct, total: score.total, percent: score.percent, at: nowIso(), durationSec });
  const key = topicKeyFor(quiz.subjectId, quiz.topicName ?? quiz.title);
  quiz.questions.forEach((q, i) => {
    if (answers[i] === null || answers[i] === undefined) return;
    recordEvidence(key, score.perQuestion[i]!.correct, 'quiz', { difficulty: q.difficulty === 'easy' ? 1 : q.difficulty === 'hard' ? 3 : 2 });
  });
  let xp = awardXp('quiz', `quiz:${attempt.id}`);
  if (score.percent >= 90) xp += awardXp('quiz_bonus', `quiz90:${attempt.id}`);
  logSession('quiz', durationSec / 60);
  xp += checkMissionReward();
  return { attempt, score, xp };
}

export function reviewCardAction(card: Card, rating: Rating) {
  const s = getState();
  const now = new Date();
  const srs = reviewCard(card.srs, rating, now);
  s.update('cards', card.id, { srs });
  s.create('reviews', { cardId: card.id, deckId: card.deckId, rating, at: now.toISOString(), intervalDays: srs.intervalDays });
  const deck = s.data.decks[card.deckId];
  recordEvidence(topicKeyFor(deck?.subjectId, deck?.topicName ?? deck?.title), rating !== 'again', 'flashcard', { difficulty: rating === 'hard' ? 3 : 2 });
  // Every 10 reviews in a day completes a "review set".
  const today = todayKey();
  const reviewsToday = live(s.data.reviews).filter((r) => localDateKey(new Date(r.at), s.profile.timeZone) === today).length + 1;
  let xp = 0;
  if (reviewsToday % 10 === 0) {
    xp += awardXp('review_set', `reviewset:${today}:${reviewsToday / 10}`);
    logSession('review', 10);
  }
  xp += checkMissionReward();
  return { srs, xp };
}

export function setTaskDone(task: StudyTask, done: boolean) {
  const s = getState();
  s.update('tasks', task.id, { done, doneAt: done ? nowIso() : null });
  if (!done) return 0;
  let xp = awardXp('session', `task:${task.id}`);
  logSession('task', task.estMinutes);
  xp += checkMissionReward();
  return xp;
}

export function dueCards(now = new Date()): Card[] {
  const s = getState();
  const decks = s.data.decks;
  return live(s.data.cards).filter((c) => decks[c.deckId] && !decks[c.deckId]!.deletedAt && isDueOn(c.srs, now, s.profile.timeZone));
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
  };
}

export function activeDays(): Set<string> {
  const s = getState();
  const tz = s.profile.timeZone;
  const days = new Set<string>();
  for (const x of live(s.data.sessions)) days.add(x.day);
  for (const r of live(s.data.reviews)) days.add(localDateKey(new Date(r.at), tz));
  for (const a of live(s.data.attempts)) days.add(localDateKey(new Date(a.at), tz));
  return days;
}

export function streak() {
  return computeStreak(activeDays(), todayKey());
}

export function currentMissions(weakTopic?: string | null) {
  const s = getState();
  const today = todayKey();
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
