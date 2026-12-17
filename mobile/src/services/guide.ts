/**
 * Calm first days, on this device only: the starting guide's progress, the one-time "Which describes
 * you?" card for students from before student types existed, "Show everything", the All tools fold
 * and dismissed "Try next" suggestions. Kept in local meta storage (never synced); signing out wipes
 * it with the rest of the device's storage, so the next person who signs in gets the guide again.
 */
import { useMemo } from 'react';
import { create } from 'zustand';
import { activityCount, experienceLevel, type ExperienceLevel } from '@learnivo/shared';
import { storage } from '@/storage/backend';
import { live, useDb } from '@/stores/db';

const KEY = 'first-days';

export interface GuidePrefs {
  /** The starting guide was finished or skipped. */
  done: boolean;
  /** Current guide step (0-based), so a student who taps "Try it" comes back to the next step. */
  step: number;
  /** Opened again from Help & about: shown even to students who would not get it otherwise. */
  replayed: boolean;
  /**
   * "Which describes you?" card: decided once, the first time Home opens. Only students who already
   * studied here without a student type get it; someone who just finished onboarding never does.
   */
  stagePrompt: 'eligible' | 'skip' | 'done' | null;
  /** "Show everything" on Home: the full app at once. */
  showAll: boolean;
  /** All tools: the student's own expanded (true) or folded (false) choice; null = default. */
  toolsExpanded: boolean | null;
  /** "Try next" suggestion ids the student hid. */
  dismissed: string[];
}

const DEFAULTS: GuidePrefs = { done: false, step: 0, replayed: false, stagePrompt: null, showAll: false, toolsExpanded: null, dismissed: [] };

export const useGuide = create<GuidePrefs & { loaded: boolean }>(() => ({ ...DEFAULTS, loaded: false }));

let loading: Promise<void> | null = null;
/** Changes made before the saved copy is read win over it. */
let early: Partial<GuidePrefs> = {};

function prefs(): GuidePrefs {
  const s = useGuide.getState();
  return { done: s.done, step: s.step, replayed: s.replayed, stagePrompt: s.stagePrompt, showAll: s.showAll, toolsExpanded: s.toolsExpanded, dismissed: s.dismissed };
}

function parse(raw: string | null): Partial<GuidePrefs> {
  if (!raw) return {};
  try {
    const p = JSON.parse(raw) as Partial<Record<keyof GuidePrefs, unknown>>;
    const out: Partial<GuidePrefs> = {};
    if (typeof p.done === 'boolean') out.done = p.done;
    if (typeof p.step === 'number' && Number.isInteger(p.step) && p.step >= 0) out.step = p.step;
    if (typeof p.replayed === 'boolean') out.replayed = p.replayed;
    if (p.stagePrompt === 'eligible' || p.stagePrompt === 'skip' || p.stagePrompt === 'done') out.stagePrompt = p.stagePrompt;
    if (typeof p.showAll === 'boolean') out.showAll = p.showAll;
    if (typeof p.toolsExpanded === 'boolean') out.toolsExpanded = p.toolsExpanded;
    if (Array.isArray(p.dismissed)) out.dismissed = p.dismissed.filter((x): x is string => typeof x === 'string').slice(-200);
    return out;
  } catch {
    return {};
  }
}

/** Reads the saved state once; safe to call from every render. */
export function loadGuide(): Promise<void> {
  loading ??= storage
    .getMeta(KEY)
    .then(parse, () => ({}))
    .then((saved) => {
      useGuide.setState({ ...DEFAULTS, ...saved, ...early, loaded: true });
      early = {};
    });
  return loading;
}

function update(patch: Partial<GuidePrefs>) {
  if (!useGuide.getState().loaded) early = { ...early, ...patch };
  useGuide.setState(patch);
  void loadGuide()
    .then(() => storage.setMeta(KEY, JSON.stringify(prefs())))
    .catch(() => undefined);
}

export const setGuideStep = (step: number) => update({ step: Math.max(0, Math.floor(step)) });
export const finishGuide = () => update({ done: true, step: 0, replayed: false });
/** Help & about → "Replay the starting guide". */
export const replayGuide = () => update({ done: false, step: 0, replayed: true });
export const decideStagePrompt = (eligible: boolean) => update({ stagePrompt: eligible ? 'eligible' : 'skip' });
export const closeStagePrompt = () => update({ stagePrompt: 'done' });
export const showEverything = () => update({ showAll: true });
export const setToolsExpanded = (expanded: boolean) => update({ toolsExpanded: expanded });
export function dismissSuggestions(ids: string[]) {
  const dismissed = useGuide.getState().dismissed;
  update({ dismissed: [...new Set([...dismissed, ...ids])].slice(-200) });
}

// Signing out wipes device storage; start the in-memory copy afresh for the next person too.
useDb.subscribe((s, prev) => {
  if (prev.profile.onboarded && !s.profile.onboarded) {
    loading = null;
    early = {};
    useGuide.setState({ ...DEFAULTS, loaded: false });
  }
});

/**
 * How settled in the student is, from finished study sessions and hand-written notes on this device
 * (labelled sample content does not count).
 */
export function useExperience(): { activities: number; level: ExperienceLevel } {
  const sessions = useDb((s) => s.data.sessions);
  const notes = useDb((s) => s.data.notes);
  return useMemo(() => {
    const activities = activityCount({
      sessions: live(sessions).filter((x) => !x.demo).length,
      ownNotes: live(notes).filter((n) => !n.demo && n.origin === 'manual').length,
    });
    return { activities, level: experienceLevel(activities) };
  }, [sessions, notes]);
}
