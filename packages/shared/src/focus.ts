/**
 * Focus timer (Pomodoro-style): pure state transitions on wall-clock times, so the timer is right
 * after the screen was closed, the phone slept or the page was reloaded.
 *
 * Rules: a focus period that runs to the end is logged in full and earns the "learning session"
 * XP once (period of 15 minutes or more). A period stopped early is logged only if at least
 * 5 minutes were done, and earns nothing. Breaks are never logged. Nothing starts by itself after
 * a break: the student decides whether to go again.
 */

export const FOCUS_LIMITS = { minFocus: 5, maxFocus: 120, minBreak: 1, maxBreak: 30, minLogged: 5, minForXp: 15 } as const;

export const FOCUS_PRESETS = [
  { id: 'classic', label: '25 min focus · 5 min break', focusMin: 25, breakMin: 5 },
  { id: 'long', label: '50 min focus · 10 min break', focusMin: 50, breakMin: 10 },
  { id: 'short', label: '15 min focus · 3 min break', focusMin: 15, breakMin: 3 },
] as const;

export interface FocusTimer {
  /** Id of the current focus period; the XP event key is built from it. */
  id: string;
  phase: 'focus' | 'break' | 'ready';
  focusMin: number;
  breakMin: number;
  label: string;
  taskId?: string | null;
  /** When the running phase ends (ms since epoch); null while paused or ready. */
  endsAt: number | null;
  /** Time left when paused or ready. */
  remainingMs: number;
  /** Focus periods finished in this run. */
  rounds: number;
  /** Id of the scheduled end-of-period notification, if any. */
  notifyId?: string | null;
}

const MIN = 60_000;

export function checkLengths(focusMin: number, breakMin: number): string | null {
  if (!Number.isInteger(focusMin) || focusMin < FOCUS_LIMITS.minFocus || focusMin > FOCUS_LIMITS.maxFocus) return `Focus time must be a whole number of minutes from ${FOCUS_LIMITS.minFocus} to ${FOCUS_LIMITS.maxFocus}.`;
  if (!Number.isInteger(breakMin) || breakMin < FOCUS_LIMITS.minBreak || breakMin > FOCUS_LIMITS.maxBreak) return `Break time must be a whole number of minutes from ${FOCUS_LIMITS.minBreak} to ${FOCUS_LIMITS.maxBreak}.`;
  return null;
}

export function startFocus(opts: { id: string; focusMin: number; breakMin: number; label?: string; taskId?: string | null; rounds?: number }, now: number): FocusTimer {
  return { id: opts.id, phase: 'focus', focusMin: opts.focusMin, breakMin: opts.breakMin, label: (opts.label ?? '').trim().slice(0, 80), taskId: opts.taskId ?? null, endsAt: now + opts.focusMin * MIN, remainingMs: opts.focusMin * MIN, rounds: opts.rounds ?? 0 };
}

export const isPaused = (t: FocusTimer) => t.phase !== 'ready' && t.endsAt === null;
export const remainingMs = (t: FocusTimer, now: number) => (t.endsAt === null ? t.remainingMs : Math.max(0, t.endsAt - now));
export const isOver = (t: FocusTimer, now: number) => t.phase !== 'ready' && t.endsAt !== null && now >= t.endsAt;
const phaseMs = (t: FocusTimer) => (t.phase === 'break' ? t.breakMin : t.focusMin) * MIN;
/** 0 to 1 of the current phase. */
export const phaseProgress = (t: FocusTimer, now: number) => (t.phase === 'ready' ? 0 : Math.min(1, Math.max(0, 1 - remainingMs(t, now) / phaseMs(t))));

export function pause(t: FocusTimer, now: number): FocusTimer {
  if (t.phase === 'ready' || t.endsAt === null) return t;
  return { ...t, remainingMs: remainingMs(t, now), endsAt: null, notifyId: null };
}

export function resume(t: FocusTimer, now: number): FocusTimer {
  if (t.phase === 'ready' || t.endsAt !== null) return t;
  return { ...t, endsAt: now + t.remainingMs };
}

/** Whole minutes of focus done so far in the current focus period. */
export function focusedMinutes(t: FocusTimer, now: number): number {
  if (t.phase !== 'focus') return 0;
  return Math.floor((t.focusMin * MIN - remainingMs(t, now)) / MIN);
}

export interface FocusOutcome {
  timer: FocusTimer;
  /** Focus periods that ran to the end during this step (each is logged and can earn XP). */
  finished: { id: string; minutes: number; earnsXp: boolean }[];
}

/**
 * Moves a timer forward to `now`: a finished focus period becomes a break that started when the
 * focus ended; a finished break becomes "ready". Safe to call at any time and as often as needed.
 */
export function advance(t: FocusTimer, now: number): FocusOutcome {
  const finished: FocusOutcome['finished'] = [];
  let timer = t;
  if (timer.phase === 'focus' && isOver(timer, now)) {
    finished.push({ id: timer.id, minutes: timer.focusMin, earnsXp: timer.focusMin >= FOCUS_LIMITS.minForXp });
    const breakEnds = timer.endsAt! + timer.breakMin * MIN;
    timer = { ...timer, phase: 'break', endsAt: breakEnds, remainingMs: timer.breakMin * MIN, rounds: timer.rounds + 1, notifyId: null };
  }
  if (timer.phase === 'break' && isOver(timer, now)) timer = { ...timer, phase: 'ready', endsAt: null, remainingMs: timer.focusMin * MIN, notifyId: null };
  return { timer, finished };
}

/** Ends the break now. */
export function skipBreak(t: FocusTimer): FocusTimer {
  return t.phase === 'break' ? { ...t, phase: 'ready', endsAt: null, remainingMs: t.focusMin * MIN, notifyId: null } : t;
}

/** Minutes to log when a focus period is stopped early (0 when under the minimum). */
export function minutesOnStop(t: FocusTimer, now: number): number {
  const m = focusedMinutes(t, now);
  return m >= FOCUS_LIMITS.minLogged ? m : 0;
}

/** "24:59", or "1:05:00" from an hour up. Rounds up so the clock shows 25:00 at the start and 0:00 only at the end. */
export function focusClock(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;
  const two = (n: number) => String(n).padStart(2, '0');
  return h ? `${h}:${two(m)}:${two(s)}` : `${m}:${two(s)}`;
}

/** Spoken form for screen readers: "24 minutes 59 seconds left". */
export function clockLabel(ms: number): string {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  const part = (n: number, unit: string) => `${n} ${unit}${n === 1 ? '' : 's'}`;
  return `${m ? `${part(m, 'minute')} ` : ''}${m && !s ? '' : `${part(s, 'second')} `}left`;
}

export interface FocusSummary {
  todayMinutes: number;
  todayCount: number;
  weekMinutes: number;
  weekCount: number;
}

/** Focus time today and in the last 7 days (today included), from logged sessions. */
export function focusSummary(sessions: readonly { kind: string; minutes: number; day: string }[], today: string): FocusSummary {
  const start = new Date(`${today}T00:00:00Z`);
  start.setUTCDate(start.getUTCDate() - 6);
  const from = start.toISOString().slice(0, 10);
  const focus = sessions.filter((s) => s.kind === 'focus');
  const todays = focus.filter((s) => s.day === today);
  const week = focus.filter((s) => s.day >= from && s.day <= today);
  const sum = (xs: typeof focus) => xs.reduce((n, s) => n + s.minutes, 0);
  return { todayMinutes: sum(todays), todayCount: todays.length, weekMinutes: sum(week), weekCount: week.length };
}

export function minutesText(min: number): string {
  if (min < 60) return `${min} min`;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return m ? `${h} h ${m} min` : `${h} h`;
}
