/**
 * Lab practice: marks one typed answer as Knowledge DNA evidence, and gives the ordinary
 * learning-session XP once for a finished set. No AI and no internet.
 */
import { computeMastery, PRACTICE_TOPICS, topicKeyOf, type EvidenceEvent, type PracticeQuestion, type PracticeTopic } from '@learnivo/shared';
import { awardXp, checkMissionReward, logSession, recordEvidence } from '@/services/learning';

export const PRACTICE_SET_SIZE = 5;

export interface PracticeStat {
  id: PracticeTopic;
  name: string;
  /** 0..1, or null while there are too few answers to measure. */
  mastery: number | null;
  attempts: number;
}

/** Mastery of each practice topic from the student's own evidence (any source: practice, quizzes or cards on the same topic). */
export function practiceStats(evidence: EvidenceEvent[], now = new Date()): PracticeStat[] {
  return PRACTICE_TOPICS.map((t) => {
    const m = computeMastery(topicKeyOf(t.subject, t.name), evidence, now);
    return { id: t.id, name: t.name, mastery: m.mastery, attempts: m.attempts };
  });
}

/** Returns XP from any mastery milestone the answer reaches. */
export function recordPracticeAnswer(q: PracticeQuestion, correct: boolean, hinted: boolean): number {
  return recordEvidence(topicKeyOf(q.subject, q.name), correct, 'practice', { difficulty: q.difficulty, hinted });
}

/**
 * A finished set: +10 XP once (the daily cap for sessions applies), the time actually spent is
 * logged as study time (1 to 30 minutes), and the daily missions are checked.
 * Returns all XP earned by finishing.
 */
export function finishPracticeSet(seed: number, startedAt: number, now = Date.now()): number {
  const xp = awardXp('session', `labpractice:${seed}`);
  if (!xp) return 0; // already finished once: nothing is logged twice
  const minutes = Math.max(1, Math.min(30, Math.round((now - startedAt) / 60_000)));
  return xp + logSession('practice', minutes) + checkMissionReward();
}
