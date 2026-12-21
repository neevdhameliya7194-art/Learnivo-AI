/**
 * The student's progress on official JEE Main questions (ADR-278): right or wrong on the latest try,
 * and bookmarks. Kept on this device only (like tool counts), wiped on sign-out with the rest of local
 * storage. Practice and exams both record it, so chapter progress and the "Incorrect" filter stay current.
 */
import { useSyncExternalStore } from 'react';
import type { MockQuestion, PyqProgress } from '@learnivo/shared';
import { storage } from '@/storage/backend';

const KEY = 'pyq-progress';
let state: Record<string, PyqProgress> = {};
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load(): Promise<void> {
  loading ??= (async () => {
    try {
      const raw = await storage.getMeta(KEY);
      const parsed: unknown = raw ? JSON.parse(raw) : null;
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        // Anything changed before the saved copy arrived wins over it.
        state = { ...(parsed as Record<string, PyqProgress>), ...state };
        emit();
      }
    } catch {
      // Unreadable progress only means chapters show as not started.
    }
  })();
  return loading;
}

function update(change: (s: Record<string, PyqProgress>) => Record<string, PyqProgress>): void {
  state = change(state);
  emit();
  void load()
    .then(() => storage.setMeta(KEY, JSON.stringify(state)))
    .catch(() => undefined);
}

/** Records a checked answer. An older result (an exam reopened later) never replaces a newer one. */
export function recordPyq(qid: string, correct: boolean, at: string = new Date().toISOString(), secs?: number): void {
  const old = state[qid];
  if (old?.at && old.at > at) return;
  update((s) => ({ ...s, [qid]: { ...s[qid], status: correct ? 'correct' : 'incorrect', at, ...(typeof secs === 'number' ? { secs: Math.max(0, Math.round(secs)) } : {}) } }));
}

/** Saves (or clears, when empty) the student's own note on a question. */
export function setPyqNote(qid: string, note: string): void {
  const text = note.trim().slice(0, 2000);
  update((s) => ({ ...s, [qid]: { ...s[qid], note: text || undefined } }));
}

/** Records every answered official question of a submitted exam, once, at the time it was submitted. */
export function recordPyqExam(questions: readonly MockQuestion[], answers: readonly (number | null)[], correct: (i: number) => boolean, at: string): void {
  const changes: Record<string, PyqProgress> = {};
  questions.forEach((q, i) => {
    const key = q.official?.qid ?? (q.id.startsWith('own:') ? q.id : null);
    if (!key || answers[i] === null || answers[i] === undefined) return;
    const old = state[key];
    if (old?.at && old.at >= at) return;
    changes[key] = { ...old, status: correct(i) ? 'correct' : 'incorrect', at };
  });
  if (Object.keys(changes).length) update((s) => ({ ...s, ...changes }));
}

export function toggleBookmark(qid: string): boolean {
  const next = !state[qid]?.bookmarked;
  update((s) => ({ ...s, [qid]: { ...s[qid], bookmarked: next } }));
  return next;
}

/** Questions answered today (local day), for the daily goal. */
export function solvedOn(progress: Readonly<Record<string, PyqProgress>>, now: Date = new Date()): number {
  const day = now.toDateString();
  return Object.values(progress).filter((p) => p.at && new Date(p.at).toDateString() === day).length;
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  void load();
  return () => {
    listeners.delete(l);
  };
};
const snapshot = () => state;

export function usePyqProgress(): Record<string, PyqProgress> {
  return useSyncExternalStore(subscribe, snapshot, snapshot);
}

/** For tests and sign-out: forget the in-memory copy (storage itself is cleared with the rest). */
export function resetPyqProgress(): void {
  state = {};
  loading = null;
  emit();
}
