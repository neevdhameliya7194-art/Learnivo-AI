/**
 * Quick add for the planner (ADR-158): one line → a task. Deterministic and local; anything not
 * recognised stays in the title. Recognised (case-insensitive, anywhere in the line):
 *   dates   today, tonight, tomorrow/tmrw, mon…sun (the next one; today counts), next mon,
 *           in 3 days / in 2 weeks, 12 dec / dec 12 / 12/12 (day first, as in India), 2026-12-12
 *   times   5pm, 5:30 pm, 17:30, at 9
 *   repeat  daily, every day, weekdays, weekly, every week, every mon (weekly from that day), monthly
 *   other   !high / !low, 45m / 1h / 1.5h / 90 min, exam / viva / midsem / endsem, revise / revision
 */
import { addDaysToKey, isValidDateKey, keyToUtcDate } from './dates';
import type { TaskRepeat } from './repeat';

export interface QuickTask {
  title: string;
  due: string | null;
  dueTime: string | null;
  repeat: TaskRepeat | null;
  priority: 1 | 2 | 3 | null;
  estMinutes: number | null;
  kind: 'task' | 'revision' | 'exam';
  /** What was understood, for the preview ("Fri 12 Dec", "17:00", …). */
  recognised: string[];
}

const DAYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
const DAY_RE = '(sun(?:day)?|mon(?:day)?|tue(?:s|sday)?|wed(?:nesday)?|thu(?:r|rs|rsday)?|fri(?:day)?|sat(?:urday)?)';
const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const MONTH_RE = '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';

const dayIndex = (word: string) => DAYS.indexOf(word.slice(0, 3).toLowerCase());
const monthIndex = (word: string) => MONTHS.indexOf(word.slice(0, 3).toLowerCase());
const weekdayOf = (key: string) => keyToUtcDate(key).getUTCDay();
const pad = (n: number) => String(n).padStart(2, '0');

/** The next date with this weekday, today included. */
function nextWeekday(today: string, dow: number, skipThisWeek = false): string {
  const diff = (dow - weekdayOf(today) + 7) % 7;
  return addDaysToKey(today, skipThisWeek ? diff + 7 : diff);
}

/** A day and month without a year: this year, or next year if it has already passed. */
function upcomingDate(today: string, day: number, month: number): string | null {
  const year = Number(today.slice(0, 4));
  for (const y of [year, year + 1]) {
    const key = `${y}-${pad(month + 1)}-${pad(day)}`;
    if (isValidDateKey(key) && key >= today) return key;
  }
  return null;
}

function label(key: string): string {
  const d = keyToUtcDate(key);
  return `${DAYS[d.getUTCDay()]![0]!.toUpperCase()}${DAYS[d.getUTCDay()]!.slice(1)} ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]![0]!.toUpperCase()}${MONTHS[d.getUTCMonth()]!.slice(1)}`;
}

export function parseQuickTask(line: string, today: string): QuickTask {
  let text = ` ${line.replace(/\s+/g, ' ').trim()} `;
  const out: QuickTask = { title: '', due: null, dueTime: null, repeat: null, priority: null, estMinutes: null, kind: 'task', recognised: [] };
  // Removes the first match (word-bounded by spaces) and returns its groups.
  const take = (re: string): RegExpExecArray | null => {
    const m = new RegExp(`(?<= )(?:${re})(?= )`, 'i').exec(text);
    if (m) text = text.slice(0, m.index) + text.slice(m.index + m[0].length);
    return m;
  };

  // Repeat (before dates, so "every mon" is read as a repeat that starts on Monday).
  let m: RegExpExecArray | null;
  if ((m = take(`every ${DAY_RE}`))) {
    out.repeat = 'weekly';
    out.due = nextWeekday(today, dayIndex(m[1]!));
  } else if (take('daily|every ?day')) out.repeat = 'daily';
  else if (take('(?:on |every )?weekdays')) out.repeat = 'weekdays';
  else if (take('weekly|every ?week')) out.repeat = 'weekly';
  else if (take('monthly|every ?month')) out.repeat = 'monthly';

  // Dates.
  if (!out.due) {
    if (take('today|tonight')) out.due = today;
    else if (take('tomorrow|tmrw|tmr')) out.due = addDaysToKey(today, 1);
    else if ((m = take('in (\\d{1,3}) (day|days|week|weeks)'))) out.due = addDaysToKey(today, Number(m[1]) * (m[2]!.startsWith('week') ? 7 : 1));
    else if ((m = take(`next ${DAY_RE}`))) out.due = nextWeekday(today, dayIndex(m[1]!), true);
    else if ((m = take(`(?:on |by )?${DAY_RE}`))) out.due = nextWeekday(today, dayIndex(m[1]!));
    else if ((m = take('(\\d{4})-(\\d{2})-(\\d{2})')) && isValidDateKey(m[0])) out.due = m[0];
    else if ((m = take(`(?:on |by )?(\\d{1,2})(?:st|nd|rd|th)? ${MONTH_RE}`))) out.due = upcomingDate(today, Number(m[1]), monthIndex(m[2]!));
    else if ((m = take(`(?:on |by )?${MONTH_RE} (\\d{1,2})(?:st|nd|rd|th)?`))) out.due = upcomingDate(today, Number(m[2]), monthIndex(m[1]!));
    else if ((m = take('(?:on |by )?(\\d{1,2})/(\\d{1,2})'))) out.due = upcomingDate(today, Number(m[1]), Number(m[2]) - 1);
  }
  if (out.repeat && !out.due) out.due = today;

  // Time: 5pm, 5:30 pm, 17:30, at 9 (a bare "at 1"–"at 7" is read as afternoon/evening).
  if ((m = take('(?:at )?(\\d{1,2})(?::(\\d{2}))? ?(am|pm)'))) {
    let h = Number(m[1]);
    const min = Number(m[2] ?? 0);
    if (h >= 1 && h <= 12 && min < 60) {
      if (m[3]!.toLowerCase() === 'pm' && h < 12) h += 12;
      if (m[3]!.toLowerCase() === 'am' && h === 12) h = 0;
      out.dueTime = `${pad(h)}:${pad(min)}`;
    }
  } else if ((m = take('(?:at )?([01]?\\d|2[0-3]):([0-5]\\d)'))) out.dueTime = `${pad(Number(m[1]))}:${m[2]}`;
  else if ((m = take('at (\\d{1,2})'))) {
    const h = Number(m[1]);
    if (h <= 23) out.dueTime = `${pad(h >= 1 && h <= 7 ? h + 12 : h)}:00`;
  }
  if (out.dueTime && !out.due) out.due = today;

  // Priority, length, kind.
  if (take('!high|!h|!!')) out.priority = 3;
  else if (take('!low|!l')) out.priority = 1;
  if ((m = take('(\\d+(?:\\.\\d+)?) ?(h|hr|hrs|hours?)'))) out.estMinutes = Math.round(Number(m[1]) * 60);
  else if ((m = take('(\\d+) ?(m|min|mins|minutes?)'))) out.estMinutes = Number(m[1]);
  if (out.estMinutes !== null) out.estMinutes = Math.min(600, Math.max(5, out.estMinutes));
  if (/\b(exam|viva|midsem|endsem)\b/i.test(text)) out.kind = 'exam';
  else if (/\b(revise|revision)\b/i.test(text)) out.kind = 'revision';

  out.title = text.replace(/\s+/g, ' ').trim().replace(/^[-–:,]+|[-–:,]+$/g, '').trim();
  if (out.due) out.recognised.push(out.due === today ? 'Today' : out.due === addDaysToKey(today, 1) ? 'Tomorrow' : label(out.due));
  if (out.dueTime) out.recognised.push(out.dueTime);
  if (out.repeat) out.recognised.push({ daily: 'Every day', weekdays: 'Weekdays', weekly: 'Every week', monthly: 'Every month' }[out.repeat]);
  if (out.priority) out.recognised.push(out.priority === 3 ? 'High priority' : 'Low priority');
  if (out.estMinutes) out.recognised.push(`${out.estMinutes} min`);
  if (out.kind !== 'task') out.recognised.push(out.kind === 'exam' ? 'Exam' : 'Revision');
  return out;
}
