import { PRACTICE_TOPICS, type StudyArea } from '@learnivo/shared';
import type { PracticeStat } from '@/services/labPractice';

export interface PathProgress {
  topics: PracticeStat[];
  measured: PracticeStat[];
  average: number | null;
  weakest: PracticeStat[];
}

/** Progress over an area's lab-practice topics, from the student's own evidence. */
export function pathProgress(area: StudyArea, stats: PracticeStat[]): PathProgress {
  const ids = new Set(PRACTICE_TOPICS.filter((t) => area.practiceSubjects.includes(t.subject)).map((t) => t.id));
  const topics = stats.filter((s) => ids.has(s.id));
  const measured = topics.filter((s) => s.mastery !== null);
  const average = measured.length ? measured.reduce((a, s) => a + (s.mastery ?? 0), 0) / measured.length : null;
  const weakest = [...measured].sort((a, b) => (a.mastery ?? 0) - (b.mastery ?? 0)).filter((s) => (s.mastery ?? 0) < 0.8).slice(0, 3);
  return { topics, measured, average, weakest };
}
