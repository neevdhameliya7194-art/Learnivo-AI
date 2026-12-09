/**
 * Opt-in usage numbers (the product spec §10: retention, first learning activity, error-free days).
 * Off by default, per account and per device. When on, one row per day is kept on the server:
 * how many learning activities were finished, the minutes studied, which kinds of tool, how many
 * times the error screen showed, and the platform. Never content, topics, scores or screens.
 * Switching it off deletes every row the account shared. See docs/METRICS.md.
 */
import { localDateKey } from '@learnivo/shared';
import { Platform } from 'react-native';
import { getState, live } from '@/stores/db';
import type { StudySession } from '@/types/models';
import { useAuth } from './auth';
import { cloudConfigured } from './config';
import { supabase } from './supabase';

export class MeasureError extends Error {}

export interface UsageDay {
  day: string;
  activities: number;
  minutes: number;
  kinds: string[];
  errors: number;
  platform: 'web' | 'android' | 'ios';
}

const userId = (): string | null => useAuth.getState().session?.user.id ?? null;
const today = (): string => localDateKey(new Date(), getState().profile.timeZone);
const platform = (): UsageDay['platform'] => (Platform.OS === 'android' || Platform.OS === 'ios' ? Platform.OS : 'web');

/** True when the signed-in account has switched sharing on, on this device. */
export function measureOn(settings = getState().settings, uid: string | null = userId()): boolean {
  return !!uid && settings.measureFor === uid;
}

/** Today's row, worked out from the study sessions on this device. */
export function usageRow(sessions: StudySession[], day: string, errors: number): UsageDay {
  const mine = sessions.filter((s) => s.day === day);
  return {
    day,
    activities: Math.min(500, mine.length),
    minutes: Math.min(1440, Math.round(mine.reduce((n, s) => n + s.minutes, 0))),
    kinds: [...new Set(mine.map((s) => s.kind))].sort(),
    errors: Math.min(500, errors),
    platform: platform(),
  };
}

let lastSent = '';
let timer: ReturnType<typeof setTimeout> | null = null;

/** Sends today's row when sharing is on. Returns whether a row was written. */
export async function pushUsage(): Promise<boolean> {
  const uid = userId();
  const sb = supabase();
  if (!uid || !sb || !measureOn()) return false;
  const day = today();
  const errors = getState().settings.errorsToday;
  const row = usageRow(live(getState().data.sessions), day, errors?.day === day ? errors.count : 0);
  const key = `${uid}:${JSON.stringify(row)}`;
  if (key === lastSent) return false;
  try {
    const { error } = await sb.from('usage_days').upsert({ user_id: uid, ...row }, { onConflict: 'user_id,day' });
    if (error) return false;
    lastSent = key;
    return true;
  } catch {
    return false; // offline: the next activity or the next start tries again
  }
}

function schedule(): void {
  if (!measureOn() || timer) return;
  timer = setTimeout(() => {
    timer = null;
    void pushUsage();
  }, 4000);
}

/** Called after a learning activity is logged. Does nothing unless sharing is on. */
export function noteActivity(): void {
  schedule();
}

/** Called when the "something went wrong" screen shows. Counted on the device; sent only if sharing is on. */
export function noteError(): void {
  try {
    const day = today();
    const prev = getState().settings.errorsToday;
    getState().setSettings({ errorsToday: { day, count: (prev?.day === day ? prev.count : 0) + 1 } });
    schedule();
  } catch {
    // The error screen must never fail because of this.
  }
}

/** Deletes every row this account shared. */
export async function deleteMyUsage(): Promise<void> {
  const uid = userId();
  const sb = supabase();
  if (!uid || !sb) throw new MeasureError('Sign in to delete the numbers you shared.');
  let failed = false;
  try {
    const { error } = await sb.from('usage_days').delete().eq('user_id', uid);
    failed = !!error;
  } catch {
    failed = true;
  }
  if (failed) throw new MeasureError('Could not reach the server. The numbers you shared will be deleted as soon as you are online.');
  lastSent = '';
}

/** What this account has shared so far, newest first, so it can be read before deciding. */
export async function myUsage(): Promise<UsageDay[]> {
  const uid = userId();
  const sb = supabase();
  if (!uid || !sb) return [];
  const { data, error } = await sb.from('usage_days').select('day,activities,minutes,kinds,errors,platform').eq('user_id', uid).order('day', { ascending: false }).limit(120);
  if (error) throw new MeasureError('Could not load what you shared. Check your connection and try again.');
  return (data ?? []) as UsageDay[];
}

/**
 * Switches sharing on or off for the signed-in account. Off always takes effect on the device at
 * once; if the server cannot be reached, the deletion is retried at the next start and the error
 * says so.
 */
export async function setMeasure(on: boolean): Promise<void> {
  const uid = userId();
  if (!uid || !cloudConfigured()) throw new MeasureError('Sign in first. Usage numbers are only shared from an account, so you can delete them later.');
  if (on) {
    getState().setSettings({ measureFor: uid, measurePurgeFor: null });
    lastSent = '';
    await pushUsage();
    return;
  }
  getState().setSettings({ measureFor: null, measurePurgeFor: uid });
  await deleteMyUsage();
  getState().setSettings({ measurePurgeFor: null });
}

/** At start and after sign-in: finish a pending deletion, then record that the app was opened today. */
export async function startMeasure(): Promise<void> {
  const uid = userId();
  if (!uid || !cloudConfigured()) return;
  if (getState().settings.measurePurgeFor === uid) {
    try {
      await deleteMyUsage();
      getState().setSettings({ measurePurgeFor: null });
    } catch {
      return; // still offline: try again next time, and share nothing meanwhile
    }
  }
  await pushUsage();
}

/** "3 activities, 25 min (quiz, tutor)". */
export function usageSentence(d: UsageDay): string {
  const parts = [`${d.activities} activit${d.activities === 1 ? 'y' : 'ies'}`, `${d.minutes} min`];
  return `${parts.join(', ')}${d.kinds.length ? ` (${d.kinds.join(', ')})` : ''}${d.errors ? `, ${d.errors} error screen${d.errors === 1 ? '' : 's'}` : ''} · ${d.platform}`;
}
