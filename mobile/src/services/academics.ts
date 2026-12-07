/**
 * Attendance tracker and grade book. No AI and no internet: the records are the student's own
 * counts and grades, and every figure shown is worked out on the device (shared/academics.ts).
 */
import { ATTENDANCE_LIMITS, checkAttendance, GRADE_LIMITS, gradePoints, sgpa } from '@learnivo/shared';
import { getState, live } from '@/stores/db';
import type { AttendanceRec, SemesterRec } from '@/types/models';

export class AcademicsError extends Error {}

const MAX_SUBJECTS = 30;

function whole(text: string | number, what: string): number {
  const t = String(text).trim();
  if (!/^\d+$/.test(t)) throw new AcademicsError(`${what} must be a whole number.`);
  return Number(t);
}

export interface AttendanceInput {
  name: string;
  attended?: string | number;
  total?: string | number;
  target?: string | number;
  /** Blank means "not known". */
  remaining?: string | number | null;
}

function readAttendance(input: AttendanceInput) {
  const name = input.name.trim().slice(0, 60);
  if (!name) throw new AcademicsError('Type the subject name.');
  const attended = whole(input.attended ?? 0, 'Classes attended');
  const total = whole(input.total ?? 0, 'Classes held');
  const target = whole(input.target ?? ATTENDANCE_LIMITS.defaultTarget, 'The required attendance');
  const problem = checkAttendance(attended, total, target);
  if (problem) throw new AcademicsError(problem);
  const rem = input.remaining === null || input.remaining === undefined || String(input.remaining).trim() === '' ? null : whole(input.remaining, 'Classes left');
  if (rem !== null && rem > ATTENDANCE_LIMITS.maxClasses) throw new AcademicsError(`Classes left must be ${ATTENDANCE_LIMITS.maxClasses} or fewer.`);
  return { name, attended, total, target, remaining: rem };
}

export function addAttendance(input: AttendanceInput): AttendanceRec {
  const fields = readAttendance(input);
  const all = live(getState().data.attendance);
  if (all.length >= MAX_SUBJECTS) throw new AcademicsError(`You can track up to ${MAX_SUBJECTS} subjects.`);
  if (all.some((a) => a.name.toLowerCase() === fields.name.toLowerCase())) throw new AcademicsError(`"${fields.name}" is already in your list.`);
  return getState().create('attendance', { ...fields, last: null });
}

export function editAttendance(id: string, input: AttendanceInput): AttendanceRec {
  const fields = readAttendance(input);
  const clash = live(getState().data.attendance).some((a) => a.id !== id && a.name.toLowerCase() === fields.name.toLowerCase());
  if (clash) throw new AcademicsError(`"${fields.name}" is already in your list.`);
  const saved = getState().update('attendance', id, { ...fields, last: null });
  if (!saved) throw new AcademicsError('This subject was not found.');
  return saved;
}

/** One class held: present or absent. A known count of classes left goes down by one. */
export function markClass(id: string, what: 'present' | 'absent'): AttendanceRec | undefined {
  const rec = getState().data.attendance[id];
  if (!rec || rec.deletedAt || rec.total >= ATTENDANCE_LIMITS.maxClasses) return undefined;
  return getState().update('attendance', id, {
    attended: rec.attended + (what === 'present' ? 1 : 0),
    total: rec.total + 1,
    remaining: rec.remaining ? rec.remaining - 1 : rec.remaining,
    last: what,
  });
}

/** Takes back the last class marked (one step). */
export function undoClass(id: string): AttendanceRec | undefined {
  const rec = getState().data.attendance[id];
  if (!rec || rec.deletedAt || !rec.last || rec.total < 1) return undefined;
  return getState().update('attendance', id, {
    attended: rec.attended - (rec.last === 'present' ? 1 : 0),
    total: rec.total - 1,
    remaining: typeof rec.remaining === 'number' ? rec.remaining + 1 : rec.remaining,
    last: null,
  });
}

export function removeAttendance(id: string): void {
  getState().remove('attendance', id);
}

// ---------- Grades ----------

export interface CourseDraft {
  name: string;
  credits: string;
  grade: string;
}

export interface SemesterDraft {
  name: string;
  mode: 'courses' | 'sgpa';
  courses: CourseDraft[];
  sgpa: string;
  credits: string;
}

function credit(text: string, what: string): number {
  const t = text.trim();
  const v = Number(t);
  if (!/^\d+(\.\d+)?$/.test(t) || v <= 0 || v > GRADE_LIMITS.maxCredits) throw new AcademicsError(`${what}: credits must be a number above 0, up to ${GRADE_LIMITS.maxCredits}.`);
  return v;
}

function readSemester(d: SemesterDraft): Omit<SemesterRec, 'id' | 'createdAt' | 'updatedAt' | 'version'> {
  const name = d.name.trim().slice(0, 40);
  if (!name) throw new AcademicsError('Name the semester, for example "Semester 3".');
  if (d.mode === 'sgpa') {
    const t = d.sgpa.trim();
    const v = Number(t);
    if (!/^\d+(\.\d+)?$/.test(t) || v > 10) throw new AcademicsError('SGPA must be a number from 0 to 10.');
    const total = Number(d.credits.trim());
    if (!/^\d+(\.\d+)?$/.test(d.credits.trim()) || total <= 0 || total > 60) throw new AcademicsError('Total credits must be a number above 0, up to 60.');
    return { name, courses: [], sgpa: v, credits: total };
  }
  const rows = d.courses.filter((c) => c.name.trim() || c.credits.trim() || c.grade.trim());
  if (!rows.length) throw new AcademicsError('Add at least one course with its credits and grade.');
  if (rows.length > GRADE_LIMITS.maxCourses) throw new AcademicsError(`A semester can hold up to ${GRADE_LIMITS.maxCourses} courses.`);
  const courses = rows.map((c, i) => {
    const label = c.name.trim() || `Course ${i + 1}`;
    const credits = credit(c.credits, label);
    if (gradePoints(c.grade) === null) throw new AcademicsError(`${label}: the grade must be O, A+, A, B+, B, C, P, F or grade points from 0 to 10.`);
    return { name: c.name.trim().slice(0, 40), credits, grade: c.grade.trim().toUpperCase() };
  });
  return { name, courses, sgpa: null, credits: null };
}

export function addSemester(d: SemesterDraft): SemesterRec {
  const fields = readSemester(d);
  if (live(getState().data.semesters).length >= GRADE_LIMITS.maxSemesters) throw new AcademicsError(`You can keep up to ${GRADE_LIMITS.maxSemesters} semesters.`);
  return getState().create('semesters', fields);
}

export function saveSemester(id: string, d: SemesterDraft): SemesterRec {
  const saved = getState().update('semesters', id, readSemester(d));
  if (!saved) throw new AcademicsError('This semester was not found.');
  return saved;
}

export function removeSemester(id: string): void {
  getState().remove('semesters', id);
}

/** A semester's SGPA and credits, from its courses or from the figures typed in. */
export function semesterResult(s: SemesterRec): { sgpa: number; credits: number; points: number; working: string[] } | null {
  if (s.courses.length) {
    const r = sgpa(s.courses);
    return r ? { sgpa: r.sgpa, credits: r.credits, points: r.points, working: r.working } : null;
  }
  return typeof s.sgpa === 'number' && typeof s.credits === 'number' ? { sgpa: s.sgpa, credits: s.credits, points: s.sgpa * s.credits, working: [] } : null;
}

export function draftOf(s?: SemesterRec, fallbackName = ''): SemesterDraft {
  const blank = (): CourseDraft => ({ name: '', credits: '', grade: '' });
  if (!s) return { name: fallbackName, mode: 'courses', courses: [blank(), blank(), blank(), blank()], sgpa: '', credits: '' };
  return {
    name: s.name,
    mode: s.courses.length ? 'courses' : 'sgpa',
    courses: s.courses.length ? s.courses.map((c) => ({ name: c.name, credits: String(c.credits), grade: c.grade })) : [blank(), blank(), blank(), blank()],
    sgpa: typeof s.sgpa === 'number' ? String(s.sgpa) : '',
    credits: typeof s.credits === 'number' ? String(s.credits) : '',
  };
}
