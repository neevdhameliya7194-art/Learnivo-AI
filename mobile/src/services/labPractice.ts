/**
 * Lab practice: marks one typed answer as Knowledge DNA evidence, and gives the ordinary
 * learning-session XP once for a finished set. No AI and no internet.
 */
import { topicKeyOf, type PracticeQuestion } from '@learnivo/shared';
import { awardXp, recordEvidence } from '@/services/learning';

export const PRACTICE_SET_SIZE = 5;

/** Returns XP from any mastery milestone the answer reaches. */
export function recordPracticeAnswer(q: PracticeQuestion, correct: boolean, hinted: boolean): number {
  return recordEvidence(topicKeyOf(q.subject, q.name), correct, 'practice', { difficulty: q.difficulty, hinted });
}

/** +10 XP once per finished set (the daily cap for sessions applies). */
export function finishPracticeSet(seed: number): number {
  return awardXp('session', `labpractice:${seed}`);
}
