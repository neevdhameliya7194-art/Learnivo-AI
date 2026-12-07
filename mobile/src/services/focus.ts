/**
 * Focus timer: keeps the running timer in settings (so it survives a reload or the app being
 * closed), logs finished focus time as a study session and awards the learning-session XP once.
 */
import { advance, checkLengths, minutesOnStop, pause, resume, skipBreak, startFocus, type FocusTimer } from '@learnivo/shared';
import { getState } from '@/stores/db';
import { uuid } from '@/utils/ids';
import { awardXp, checkMissionReward, logSession } from './learning';
import { cancelReminder, scheduleReminder } from './notifications';

const current = (): FocusTimer | null => getState().settings.focus ?? null;
const save = (focus: FocusTimer | null) => getState().setSettings({ focus });

/** A notification for the end of the running period, only if reminders are already allowed. */
function notify(t: FocusTimer) {
  if (t.endsAt === null || t.phase === 'ready') return;
  const title = t.phase === 'focus' ? 'Focus session complete' : 'Break over';
  const body = t.phase === 'focus' ? `Well done. Take a ${t.breakMin}-minute break.` : 'Ready for the next focus session when you are.';
  void scheduleReminder(title, body, new Date(t.endsAt)).then((notifyId) => {
    const now = current();
    if (!notifyId) return;
    // The timer may have been paused or stopped while this was being scheduled.
    if (now && now.id === t.id && now.phase === t.phase && now.endsAt === t.endsAt) save({ ...now, notifyId });
    else void cancelReminder(notifyId);
  });
}

export function beginFocus(opts: { focusMin: number; breakMin: number; label?: string; taskId?: string | null; rounds?: number }, now = Date.now()): string | null {
  const error = checkLengths(opts.focusMin, opts.breakMin);
  if (error) return error;
  const t = startFocus({ id: uuid(), ...opts }, now);
  save(t);
  notify(t);
  return null;
}

export interface FocusResult {
  minutes: number;
  xp: number;
  label: string;
  taskId: string | null;
  /** False when the session was ended before its time. */
  completed: boolean;
}

/**
 * Brings the saved timer up to date. A focus period that has run out is logged (once) and its XP
 * awarded; the result is returned so the screen can show it.
 */
export function syncFocus(now = Date.now()): FocusResult | null {
  const t = current();
  if (!t) return null;
  const out = advance(t, now);
  if (out.timer === t) return null;
  let result: FocusResult | null = null;
  for (const f of out.finished) {
    let xp = logSession('focus', f.minutes);
    if (f.earnsXp) xp += awardXp('session', `focus:${f.id}`);
    xp += checkMissionReward();
    result = { minutes: f.minutes, xp, label: t.label, taskId: t.taskId ?? null, completed: true };
  }
  save(out.timer);
  if (out.timer.phase === 'break') notify(out.timer);
  return result;
}

export function pauseFocus(now = Date.now()) {
  const t = current();
  if (!t) return;
  void cancelReminder(t.notifyId);
  save(pause(t, now));
}

export function resumeFocus(now = Date.now()) {
  const t = current();
  if (!t) return;
  const next = resume(t, now);
  save(next);
  notify(next);
}

export function skipFocusBreak() {
  const t = current();
  if (!t) return;
  void cancelReminder(t.notifyId);
  save(skipBreak(t));
}

/** Starts the next focus period with the same lengths, label and task. */
export function nextFocusRound(now = Date.now()): string | null {
  const t = current();
  if (!t) return 'There is no timer to continue.';
  return beginFocus({ focusMin: t.focusMin, breakMin: t.breakMin, label: t.label, taskId: t.taskId, rounds: t.rounds }, now);
}

/** Ends the timer. Focus time done so far is logged if it is 5 minutes or more; no XP for a part session. */
export function stopFocus(now = Date.now()): FocusResult | null {
  const t = current();
  if (!t) return null;
  void cancelReminder(t.notifyId);
  const minutes = minutesOnStop(t, now);
  let xp = 0;
  if (minutes) xp = logSession('focus', minutes) + checkMissionReward();
  save(null);
  return t.phase === 'focus' ? { minutes, xp, label: t.label, taskId: t.taskId ?? null, completed: false } : null;
}
