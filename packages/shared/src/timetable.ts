/**
 * Weekly class timetable. Only days of the week and minutes since midnight are stored, so the same
 * week repeats until the student changes it. No AI and no internet.
 */

export const TIMETABLE_LIMITS = { maxSlots: 80, subjectMax: 60, roomMax: 30, minMinutes: 10, maxMinutes: 600, marksKept: 60 } as const;
export const WEEKDAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'] as const;
export const WEEKDAYS_SHORT = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'] as const;

export type SlotKind = 'lecture' | 'lab' | 'tutorial';
export const SLOT_KINDS: SlotKind[] = ['lecture', 'lab', 'tutorial'];
export const SLOT_KIND_LABEL: Record<SlotKind, string> = { lecture: 'Lecture', lab: 'Lab', tutorial: 'Tutorial' };

/** What happened to one class on one date. */
export type ClassMark = 'present' | 'absent' | 'cancelled';

export interface Slot {
  id: string;
  /** 0 = Monday … 6 = Sunday. */
  day: number;
  /** Minutes since midnight. */
  start: number;
  end: number;
  subject: string;
  room?: string | null;
  kind: SlotKind;
}

/** Reads "9:30", "09.30", "0930", "9 am", "2:15 pm" or "14:30" as minutes since midnight. */
export function parseClock(text: string): number | null {
  const t = text.trim().toLowerCase().replace(/\s+/g, ' ');
  const m = /^(\d{1,2})(?:[:.]?(\d{2}))?\s*(a\.?m\.?|p\.?m\.?)?$/.exec(t);
  if (!m) return null;
  let h = Number(m[1]);
  const min = m[2] ? Number(m[2]) : 0;
  const half = m[3]?.replace(/\./g, '');
  if (min > 59) return null;
  if (half) {
    if (h < 1 || h > 12) return null;
    if (half === 'am') h = h === 12 ? 0 : h;
    else h = h === 12 ? 12 : h + 12;
  } else if (h > 23) return null;
  return h * 60 + min;
}

/**
 * Reads a class time. A time typed without am or pm from 1:00 to 6:59 is taken as the afternoon,
 * because classes are not held before dawn; a leading zero ("01:30") is read as 24-hour time.
 */
export function parseClassTime(text: string): number | null {
  const m = parseClock(text);
  if (m === null) return null;
  const t = text.trim().toLowerCase();
  const marked = t.endsWith('m') || t.endsWith('m.');
  const twentyFourHour = t.startsWith('0');
  return !marked && !twentyFourHour && m >= 60 && m < 420 ? m + 720 : m;
}

const clockFormatters = new Map<string, Intl.DateTimeFormat>();

/** Minutes since midnight of an instant, in the given IANA time zone. */
export function minutesOfDay(date: Date, timeZone: string): number {
  let f = clockFormatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-GB', { timeZone, hour: '2-digit', minute: '2-digit', hour12: false });
    clockFormatters.set(timeZone, f);
  }
  const parts = f.formatToParts(date);
  const get = (type: string) => Number(parts.find((x) => x.type === type)?.value ?? 0);
  return (get('hour') % 24) * 60 + get('minute');
}

/** "50 min", "1 h", "1 h 30 min". */
export function durationLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h ? (m ? `${h} h ${m} min` : `${h} h`) : `${m} min`;
}

/** "9:30 am", "12:05 pm". */
export function classTime(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  const h24 = Math.floor(m / 60);
  const h = h24 % 12 === 0 ? 12 : h24 % 12;
  return `${h}:${String(m % 60).padStart(2, '0')} ${h24 < 12 ? 'am' : 'pm'}`;
}

/** "14:30", for time fields. */
export function clockField(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;
}

export function checkSlot(s: { day: number; start: number | null; end: number | null; subject: string; room?: string | null }): string | null {
  if (!s.subject.trim()) return 'Type the subject.';
  if (s.subject.trim().length > TIMETABLE_LIMITS.subjectMax) return `Keep the subject to ${TIMETABLE_LIMITS.subjectMax} characters.`;
  if ((s.room ?? '').trim().length > TIMETABLE_LIMITS.roomMax) return `Keep the room to ${TIMETABLE_LIMITS.roomMax} characters.`;
  if (!Number.isInteger(s.day) || s.day < 0 || s.day > 6) return 'Choose a day.';
  if (s.start === null) return 'Type the start time like 9:30 or 2:15 pm.';
  if (s.end === null) return 'Type the end time like 10:20 or 3:05 pm.';
  if (s.end <= s.start) return 'The class must end after it starts. For an afternoon class type pm or use 24-hour time, like 2:15 pm or 14:15.';
  const length = s.end - s.start;
  if (length < TIMETABLE_LIMITS.minMinutes) return `A class is at least ${TIMETABLE_LIMITS.minMinutes} minutes long.`;
  if (length > TIMETABLE_LIMITS.maxMinutes) return `A class is at most ${TIMETABLE_LIMITS.maxMinutes / 60} hours long.`;
  return null;
}

const byStart = (a: Slot, b: Slot) => a.start - b.start || a.end - b.end || a.subject.localeCompare(b.subject);

export function slotsOn(slots: Slot[], day: number): Slot[] {
  return slots.filter((s) => s.day === day).sort(byStart);
}

/** Another class on the same day whose time overlaps, if any. Back-to-back classes do not clash. */
export function findClash(slots: Slot[], candidate: Pick<Slot, 'day' | 'start' | 'end'>, ignoreId?: string): Slot | null {
  return slots.find((s) => s.id !== ignoreId && s.day === candidate.day && s.start < candidate.end && candidate.start < s.end) ?? null;
}

/** Day of the week (0 = Monday) of a YYYY-MM-DD date, whatever the device's time zone. */
export function dayOfDateKey(dateKey: string): number {
  const [y, m, d] = dateKey.split('-').map(Number);
  const sundayFirst = new Date(Date.UTC(y!, (m ?? 1) - 1, d ?? 1)).getUTCDay();
  return (sundayFirst + 6) % 7;
}

export interface NextClass {
  slot: Slot;
  /** 0 = today, 1 = tomorrow … up to 7 (the same weekday next week). */
  daysAhead: number;
  /** 0 while the class is going on. */
  minutesUntil: number;
  ongoing: boolean;
}

/** The class going on now, or else the next one to start, looking up to a week ahead. */
export function nextClass(slots: Slot[], day: number, minutes: number): NextClass | null {
  for (let ahead = 0; ahead <= 7; ahead++) {
    const list = slotsOn(slots, (day + ahead) % 7).filter((s) => (ahead === 0 ? s.end > minutes : ahead === 7 ? s.end <= minutes : true));
    const slot = list[0];
    if (!slot) continue;
    const ongoing = ahead === 0 && slot.start <= minutes;
    return { slot, daysAhead: ahead, minutesUntil: ongoing ? 0 : ahead * 1440 + slot.start - minutes, ongoing };
  }
  return null;
}

/** "now, until 10:20 am", "today at 2:15 pm", "tomorrow at 9:00 am", "on Monday at 9:00 am". */
export function describeNext(n: NextClass, today: number): string {
  if (n.ongoing) return `now, until ${classTime(n.slot.end)}`;
  const at = `at ${classTime(n.slot.start)}`;
  if (n.daysAhead === 0) return `today ${at}`;
  if (n.daysAhead === 1) return `tomorrow ${at}`;
  return `on ${WEEKDAYS[(today + n.daysAhead) % 7]} ${at}`;
}

export interface WeekSummary {
  classes: number;
  minutes: number;
  /** Days of the week that have at least one class. */
  days: number;
  bySubject: { subject: string; classes: number; minutes: number }[];
}

export function weekSummary(slots: Slot[]): WeekSummary {
  const map = new Map<string, { subject: string; classes: number; minutes: number }>();
  const days = new Set<number>();
  let minutes = 0;
  for (const s of slots) {
    days.add(s.day);
    minutes += s.end - s.start;
    const key = s.subject.trim().toLowerCase();
    const row = map.get(key) ?? { subject: s.subject.trim(), classes: 0, minutes: 0 };
    row.classes++;
    row.minutes += s.end - s.start;
    map.set(key, row);
  }
  return { classes: slots.length, minutes, days: days.size, bySubject: [...map.values()].sort((a, b) => b.minutes - a.minutes || a.subject.localeCompare(b.subject)) };
}

/**
 * How one class changes a subject's attendance count when its mark changes. A cancelled class and
 * an unmarked one count as "not held".
 */
export function attendanceDelta(before: ClassMark | null | undefined, after: ClassMark | null | undefined): { attended: number; total: number } {
  const value = (m: ClassMark | null | undefined) => (m === 'present' ? { attended: 1, total: 1 } : m === 'absent' ? { attended: 0, total: 1 } : { attended: 0, total: 0 });
  const a = value(after);
  const b = value(before);
  return { attended: a.attended - b.attended, total: a.total - b.total };
}

/** Keeps the newest marks only, so a slot's record stays small term after term. */
export function trimMarks(marks: Record<string, ClassMark>, keep: number = TIMETABLE_LIMITS.marksKept): Record<string, ClassMark> {
  const keys = Object.keys(marks).sort();
  if (keys.length <= keep) return marks;
  const out: Record<string, ClassMark> = {};
  for (const k of keys.slice(keys.length - keep)) out[k] = marks[k]!;
  return out;
}
