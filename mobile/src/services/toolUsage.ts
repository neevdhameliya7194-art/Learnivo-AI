/**
 * Which tools this student opens, so Home can put their own favourites first (ADR-273).
 * Counts stay on this device only (never synced or sent anywhere) and are wiped on sign-out with the rest
 * of local storage. Older uses fade: each count is halved once a fortnight, so habits can change.
 */
import { useSyncExternalStore } from 'react';
import { storage } from '@/storage/backend';

const KEY = 'tool-usage';
const FADE_MS = 14 * 24 * 60 * 60 * 1000;

type Usage = { counts: Record<string, number>; fadedAt: number };

let state: Usage = { counts: {}, fadedAt: Date.now() };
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
