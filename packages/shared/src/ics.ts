/**
 * Calendar export (ADR-175): open study tasks with a date as an iCalendar (.ics) file that Google
 * Calendar, Outlook and phone calendars can import. Plain text built here; nothing is sent anywhere.
 */
import type { TaskRepeat } from './repeat';

export interface IcsTask {
  id: string;
  title: string;
  due?: string | null; // YYYY-MM-DD
  dueTime?: string | null; // HH:mm
  estMinutes: number;
  done: boolean;
  kind?: string;
  repeat?: TaskRepeat | null;
  repeatAnchor?: number | null;
  repeatFrom?: string | null;
}

/** RFC 5545 text escaping: backslash, semicolon, comma and line breaks. */
export function icsEscape(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r\n|\r|\n/g, '\\n');
}

const utf8Length = (ch: string) => {
  const cp = ch.codePointAt(0)!;
  return cp < 0x80 ? 1 : cp < 0x800 ? 2 : cp < 0x10000 ? 3 : 4;
};

/** Folds a content line to at most 75 octets per line, never splitting a character. */
export function foldIcsLine(line: string): string {
  const parts: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const n = utf8Length(ch);
    // Continuation lines start with a space, which counts towards their 75.
    if (bytes + n > (parts.length ? 74 : 75)) {
      parts.push(cur);
      cur = '';
      bytes = 0;
    }
    cur += ch;
    bytes += n;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

function rrule(repeat: TaskRepeat, anchor: number | null | undefined): string {
  switch (repeat) {
    case 'daily':
      return 'FREQ=DAILY';
    case 'weekdays':
      return 'FREQ=WEEKLY;BYDAY=MO,TU,WE,TH,FR';
    case 'weekly':
      return 'FREQ=WEEKLY';
    case 'monthly': {
      // Like the app: day 31 means the last day of a shorter month.
      const a = Math.min(31, Math.max(1, anchor ?? 1));
      if (a <= 28) return `FREQ=MONTHLY;BYMONTHDAY=${a}`;
      return `FREQ=MONTHLY;BYMONTHDAY=${Array.from({ length: a - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1`;
    }
  }
}

const compactDate = (key: string) => key.replace(/-/g, '');
function nextDay(key: string): string {
  const [y, m, d] = key.split('-').map(Number);
  const t = new Date(Date.UTC(y!, m! - 1, d! + 1));
  return t.toISOString().slice(0, 10);
}

/**
 * Builds the calendar. Times are "floating" (no time zone), so the calendar shows them at the same
 * clock time the student set. A repeating task's id is that of the first task in its chain, so
 * importing again updates the event instead of adding a copy in calendars that match by UID.
 */
export function tasksToIcs(tasks: readonly IcsTask[], now: Date): { ics: string; count: number } {
  const byId = new Map(tasks.map((t) => [t.id, t]));
  const root = (t: IcsTask) => {
    let cur = t;
    const seen = new Set<string>();
    while (cur.repeatFrom && byId.has(cur.repeatFrom) && !seen.has(cur.id)) {
      seen.add(cur.id);
      cur = byId.get(cur.repeatFrom)!;
    }
    return cur.repeatFrom ?? cur.id;
  };
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Learnivo AI//Study planner//EN', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Learnivo study plan'];
  let count = 0;
  // Earliest first, so if two open copies of one repeating chain exist (an earlier one was
  // un-ticked), the earlier one is kept: a calendar file must not repeat a UID.
  const open = tasks.filter((t) => !t.done && t.due && /^\d{4}-\d{2}-\d{2}$/.test(t.due));
  open.sort((a, b) => `${a.due} ${a.dueTime ?? ''}`.localeCompare(`${b.due} ${b.dueTime ?? ''}`));
  const uids = new Set<string>();
  for (const t of open) {
    if (!t.due) continue;
    const uid = root(t);
    if (uids.has(uid)) continue;
    uids.add(uid);
    count++;
    lines.push('BEGIN:VEVENT', `UID:${uid}@learnivo.app`, `DTSTAMP:${stamp}`);
    if (t.dueTime && /^([01]\d|2[0-3]):[0-5]\d$/.test(t.dueTime)) {
      lines.push(`DTSTART:${compactDate(t.due)}T${t.dueTime.replace(':', '')}00`, `DURATION:PT${Math.max(5, Math.round(t.estMinutes))}M`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${compactDate(t.due)}`, `DTEND;VALUE=DATE:${compactDate(nextDay(t.due))}`);
    }
    lines.push(`SUMMARY:${icsEscape(t.kind === 'exam' ? `Exam: ${t.title}` : t.title)}`);
    lines.push(`DESCRIPTION:${icsEscape(`From the Learnivo planner · about ${Math.round(t.estMinutes)} min`)}`);
    if (t.repeat) lines.push(`RRULE:${rrule(t.repeat, t.repeatAnchor)}`);
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return { ics: lines.map(foldIcsLine).join('\r\n') + '\r\n', count };
}
