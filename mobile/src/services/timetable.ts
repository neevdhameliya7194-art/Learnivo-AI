/**
 * Weekly class timetable, and marking a class present, absent or cancelled on a date. A mark
 * updates the Attendance tracker for that subject exactly once, however often it is changed
 * (shared/timetable.ts attendanceDelta). No AI and no internet.
 */
import { ATTENDANCE_LIMITS, attendanceDelta, checkSlot, dayOfDateKey, daysBetweenKeys, findClash, isValidDateKey, parseClassTime, TIMETABLE_LIMITS, trimMarks, WEEKDAYS, type ClassMark, type SlotKind } from '@learnivo/shared';
import { addAttendance } from '@/services/academics';
import { todayKey } from '@/services/learning';
import { getState, live } from '@/stores/db';
import type { AttendanceRec, TimetableRec } from '@/types/models';

export class TimetableError extends Error {}

/** How far back a class can still be marked. */
export const MARK_BACK_DAYS = 30;

export interface SlotInput {
  day: number;
  start: string;
  end: string;
  subject: string;
  room?: string;
  kind?: SlotKind;
}

const tidy = (text: string) => text.replace(/\s+/g, ' ').trim();

/** The values a class would be saved with, or a plain-language problem. */
export function readSlot(input: SlotInput): { day: number; start: number; end: number; subject: string; room: string | null; kind: SlotKind } {
  const start = parseClassTime(input.start);
  const end = parseClassTime(input.end);
  const subject = tidy(input.subject);
  const room = tidy(input.room ?? '');
  const problem = checkSlot({ day: input.day, start, end, subject, room });
  if (problem) throw new TimetableError(problem);
  return { day: input.day, start: start!, end: end!, subject, room: room || null, kind: input.kind ?? 'lecture' };
}

export interface SavedSlot {
  rec: TimetableRec;
  /** Another class at an overlapping time on the same day, if any. Saved anyway: batches and alternate weeks overlap. */
  clash: TimetableRec | null;
}

export function addSlot(input: SlotInput): SavedSlot {
  const fields = readSlot(input);
  const all = live(getState().data.timetable);
  if (all.length >= TIMETABLE_LIMITS.maxSlots) throw new TimetableError(`A timetable holds up to ${TIMETABLE_LIMITS.maxSlots} classes a week.`);
  if (all.some((s) => s.day === fields.day && s.start === fields.start && s.end === fields.end && s.subject.toLowerCase() === fields.subject.toLowerCase())) {
    throw new TimetableError('That class is already in your timetable.');
  }
  const clash = findClash(all, fields) as TimetableRec | null;
  return { rec: getState().create('timetable', { ...fields, marks: {}, attendanceId: null }), clash };
}

export function editSlot(id: string, input: SlotInput): SavedSlot {
  const fields = readSlot(input);
  const old = getState().data.timetable[id];
  if (!old || old.deletedAt) throw new TimetableError('This class was not found.');
  const all = live(getState().data.timetable);
  // A different subject is a different class: its marks belonged to the old subject's attendance.
  const sameSubject = old.subject.toLowerCase() === fields.subject.toLowerCase();
  const saved = getState().update('timetable', id, { ...fields, ...(sameSubject ? {} : { marks: {}, attendanceId: null }) });
  if (!saved) throw new TimetableError('This class was not found.');
  return { rec: saved, clash: findClash(all, fields, id) as TimetableRec | null };
}

export function removeSlot(id: string): void {
  getState().remove('timetable', id);
}

/** The attendance record a class counts towards: the linked one, or else the subject of the same name. */
export function attendanceFor(slot: Pick<TimetableRec, 'attendanceId' | 'subject'>, list: AttendanceRec[] = live(getState().data.attendance)): AttendanceRec | undefined {
  return list.find((a) => a.id === slot.attendanceId) ?? list.find((a) => a.name.toLowerCase() === slot.subject.toLowerCase());
}

/**
 * Marks one class on one date, or clears the mark with null. Present and absent count as a class
 * held; cancelled does not. Changing a mark moves the subject's attendance by the difference only.
 */
export function markSlot(id: string, dateKey: string, mark: ClassMark | null, today: string = todayKey()): TimetableRec {
  const s = getState();
  const slot = s.data.timetable[id];
  if (!slot || slot.deletedAt) throw new TimetableError('This class was not found.');
  if (!isValidDateKey(dateKey) || dayOfDateKey(dateKey) !== slot.day) throw new TimetableError(`This class is held on ${WEEKDAYS[slot.day]}s.`);
  if (dateKey > today) throw new TimetableError('A class can be marked on the day it is held or afterwards, not before.');
  if (daysBetweenKeys(dateKey, today) > MARK_BACK_DAYS) throw new TimetableError(`A class can be marked up to ${MARK_BACK_DAYS} days back. For older classes, change the counts in the Attendance tracker.`);
  const previous = slot.marks?.[dateKey] ?? null;
  if (previous === mark) return slot;

  const all = live(s.data.attendance);
  const linked = all.find((a) => a.id === slot.attendanceId);
  let record = linked ?? all.find((a) => a.name.toLowerCase() === slot.subject.toLowerCase());
  // When the linked subject was removed from the tracker, its history went with it: count afresh.
  const delta = attendanceDelta(slot.attendanceId && !linked ? null : previous, mark);
  if (delta.attended !== 0 || delta.total !== 0) {
    record ??= addAttendance({ name: slot.subject });
    const total = Math.max(0, record.total + delta.total);
    if (total > ATTENDANCE_LIMITS.maxClasses) throw new TimetableError(`A subject holds up to ${ATTENDANCE_LIMITS.maxClasses} classes.`);
    const attended = Math.min(total, Math.max(0, record.attended + delta.attended));
    const remaining = typeof record.remaining === 'number' ? Math.max(0, record.remaining - delta.total) : record.remaining;
    // "last" drives the tracker's own one-step undo; a class marked here is undone here instead.
    record = s.update('attendance', record.id, { attended, total, remaining, last: null }) ?? record;
  }
  const marks = { ...(slot.marks ?? {}) };
  if (mark) marks[dateKey] = mark;
  else delete marks[dateKey];
  const saved = s.update('timetable', id, { marks: trimMarks(marks), attendanceId: record?.id ?? null });
  if (!saved) throw new TimetableError('This class was not found.');
  return saved;
}

/** Subject names already used anywhere in the app, to tap instead of typing. */
export function subjectSuggestions(limit = 10): string[] {
  const d = getState().data;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const name of [...live(d.timetable).map((x) => x.subject), ...live(d.attendance).map((x) => x.name), ...live(d.subjects).map((x) => x.name)]) {
    const key = name.trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push(name.trim());
    if (out.length >= limit) break;
  }
  return out;
}
