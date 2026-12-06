import { getState, live } from '@/stores/db';
import { COLLECTIONS } from '@/types/models';

/**
 * A sample subject that the student has filed their own work under becomes a
 * normal subject (no "Sample" badge, synced like any other). Returns the count.
 */
export function adoptUsedDemoSubjects(): number {
  const s = getState();
  const used = new Set<string>();
  for (const c of COLLECTIONS) {
    if (c === 'subjects') continue;
    for (const r of live(s.data[c] as Record<string, { id: string; demo?: boolean; deletedAt?: string | null; subjectId?: string | null; createdAt: string; updatedAt: string; version: number }>)) {
      if (!r.demo && r.subjectId) used.add(r.subjectId);
    }
  }
  let n = 0;
  for (const id of used) {
    const subject = s.data.subjects[id];
    if (subject?.demo && !subject.deletedAt) {
      s.update('subjects', id, { demo: false });
      n++;
    }
  }
  return n;
}
