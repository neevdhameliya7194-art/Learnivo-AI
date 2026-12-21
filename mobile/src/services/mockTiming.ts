/**
 * Time per question in a mock exam, for the mistake analysis after it (packages/shared/src/mock.ts,
 * analyseMock). The player adds the time a question was on screen whenever the student leaves it,
 * the app goes to the background, or the exam is submitted. Stored on the mock as `timeSpentMs`.
 */
import { getState } from '@/stores/db';

/** Adds `ms` to question `index` of an active mock. Ignored after submission and for invalid input. */
export function addMockTime(id: string, index: number, ms: number) {
  const mock = getState().data.mocks[id];
  if (!mock || mock.status !== 'active' || !(ms > 0) || !Number.isInteger(index) || index < 0 || index >= mock.questions.length) return;
  const prev = mock.timeSpentMs?.length === mock.questions.length ? mock.timeSpentMs : mock.questions.map(() => 0);
  // No question can take longer than the whole exam.
  const cap = Math.max(0, Date.parse(mock.endsAt) - Date.parse(mock.startedAt));
  getState().update('mocks', id, { timeSpentMs: prev.map((t, i) => (i === index ? Math.min(cap, Math.round((t || 0) + ms)) : t)) });
}
