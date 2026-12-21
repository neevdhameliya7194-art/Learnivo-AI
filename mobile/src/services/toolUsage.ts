/**
 * Which tools this student opens, so Home can put their own favourites first (ADR-273).
 * Counts stay on this device only (never synced or sent anywhere) and are wiped on sign-out with the rest
 * of local storage. Older uses fade: each count is halved once a fortnight, so habits can change.
 */
import { useMemo, useSyncExternalStore } from 'react';
import { storage } from '@/storage/backend';
import { useDb } from '@/stores/db';

const KEY = 'tool-usage';
/** Features the student has used at least once (also on device only), so "Try next" never suggests them. */
const TRIED_KEY = 'tools-tried';
const FADE_MS = 14 * 24 * 60 * 60 * 1000;

type Usage = { counts: Record<string, number>; fadedAt: number };

let state: Usage = { counts: {}, fadedAt: Date.now() };
let tried: string[] = [];
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function fade(u: Usage, now: number): Usage {
  if (now - u.fadedAt < FADE_MS) return u;
  const counts: Record<string, number> = {};
  for (const [k, v] of Object.entries(u.counts)) if (v >= 2) counts[k] = Math.floor(v / 2);
  return { counts, fadedAt: now };
}

function load(): Promise<void> {
  loading ??= read();
  return loading;
}

async function read(): Promise<void> {
  try {
    const raw = await storage.getMeta(KEY);
    const parsed = raw ? (JSON.parse(raw) as Partial<Usage>) : null;
    if (parsed && typeof parsed.counts === 'object' && parsed.counts) {
      state = fade({ counts: { ...parsed.counts }, fadedAt: Number(parsed.fadedAt) || Date.now() }, Date.now());
      emit();
    }
  } catch {
    // Unreadable counts only mean Home shows the default shortcuts.
  }
  try {
    const raw = await storage.getMeta(TRIED_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (Array.isArray(parsed)) {
      tried = [...new Set([...parsed.filter((x): x is string => typeof x === 'string'), ...tried])];
      emit();
    }
  } catch {
    // Unreadable: "Try next" may suggest a tool the student already knows; nothing else depends on it.
  }
}

/** Records one opening of a tool (e.g. 'practice', 'visualize'). */
export function recordTool(id: string): void {
  // Counted only after the saved counts are loaded, so an early tap can't overwrite them.
  void load().then(() => {
    state = fade({ counts: { ...state.counts, [id]: (state.counts[id] ?? 0) + 1 }, fadedAt: state.fadedAt }, Date.now());
    emit();
    return storage.setMeta(KEY, JSON.stringify(state));
  }).catch(() => undefined);
}

/** Records that the student used a feature (e.g. finished a review, saved a note), without counting it as a favourite. */
export function markTried(id: string): void {
  if (tried.includes(id)) return;
  tried = [...tried, id];
  emit();
  void load()
    .then(() => storage.setMeta(TRIED_KEY, JSON.stringify(tried)))
    .catch(() => undefined);
}

const subscribe = (l: () => void) => {
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
};

/** Tools opened from Home or All tools, plus features used anywhere: what "Try next" leaves out. */
export function useTriedTools(): ReadonlySet<string> {
  void load();
  const counts = useSyncExternalStore(subscribe, () => state.counts, () => state.counts);
  const list = useSyncExternalStore(subscribe, () => tried, () => tried);
  return useMemo(() => new Set([...Object.keys(counts).filter((k) => (counts[k] ?? 0) > 0), ...list]), [counts, list]);
}

// Signing out (or deleting the account) wipes device storage; forget the in-memory copies too, so
// the next person on this device starts fresh.
useDb.subscribe((s, prev) => {
  if (prev.profile.onboarded && !s.profile.onboarded) {
    state = { counts: {}, fadedAt: Date.now() };
    tried = [];
    loading = null;
    emit();
  }
});

export function useToolUsage(): Record<string, number> {
  void load();
  return useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => state.counts,
    () => state.counts,
  );
}
