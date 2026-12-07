/**
 * Attendance and grade arithmetic. Exact whole-number maths for attendance so that "you can miss
 * 2 more" is never off by one; grade points on a 10-point scale with credits.
 */

export const ATTENDANCE_LIMITS = { maxClasses: 2000, defaultTarget: 75 } as const;

export interface AttendanceStatus {
  /** Rounded to one decimal place, for display. */
  percent: number;
  status: 'none' | 'safe' | 'edge' | 'short' | 'unreachable';
  /** Classes that can still be missed in a row while staying at or above the target. */
  canMiss: number;
  /** Classes that must be attended in a row to get back to the target. */
  mustAttend: number;
  message: string;
}

export function checkAttendance(attended: number, total: number, target: number): string | null {
  if (!Number.isInteger(total) || total < 0 || total > ATTENDANCE_LIMITS.maxClasses) return `Classes held must be a whole number from 0 to ${ATTENDANCE_LIMITS.maxClasses}.`;
  if (!Number.isInteger(attended) || attended < 0) return 'Classes attended must be a whole number, 0 or more.';
  if (attended > total) return 'Classes attended cannot be more than classes held.';
  if (!Number.isInteger(target) || target < 1 || target > 100) return 'The required attendance must be a whole percentage from 1 to 100.';
  return null;
}

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? '' : 'es'}`;

export function attendanceStatus(attended: number, total: number, target: number): AttendanceStatus {
  if (total === 0) return { percent: 0, status: 'none', canMiss: 0, mustAttend: 0, message: 'No classes held yet.' };
  const percent = Math.round((attended * 1000) / total) / 10;
  if (attended * 100 >= target * total) {
    // Missing m more keeps attended / (total + m) ≥ target / 100.
    const canMiss = Math.floor((attended * 100 - target * total) / target);
    return canMiss > 0
      ? { percent, status: 'safe', canMiss, mustAttend: 0, message: `You can miss the next ${plural(canMiss, 'class')} and still be at ${target}% or above.` }
      : { percent, status: 'edge', canMiss: 0, mustAttend: 0, message: `You are at the limit: missing the next class takes you below ${target}%.` };
  }
  if (target === 100) return { percent, status: 'unreachable', canMiss: 0, mustAttend: 0, message: '100% cannot be reached once a class has been missed.' };
  // Attending n more in a row: (attended + n) / (total + n) ≥ target / 100.
  const mustAttend = Math.ceil((target * total - attended * 100) / (100 - target));
  return { percent, status: 'short', canMiss: 0, mustAttend, message: `Attend the next ${plural(mustAttend, 'class')} without a miss to reach ${target}%.` };
}

export interface AttendanceForecast {
  reachable: boolean;
  /** Of the classes still to come, how many can be missed while finishing at or above the target. */
  maxMiss: number;
  /** Final percentage if every remaining class is attended (one decimal). */
  bestPercent: number;
  message: string;
}

/** What is possible by the end of term, given the number of classes still to be held. */
export function attendanceForecast(attended: number, total: number, target: number, remaining: number): AttendanceForecast {
  const finalTotal = total + remaining;
  const bestPercent = finalTotal ? Math.round(((attended + remaining) * 1000) / finalTotal) / 10 : 0;
  // Need attended + remaining − m ≥ target × finalTotal / 100.
  const maxMiss = Math.floor(((attended + remaining) * 100 - target * finalTotal) / 100);
  if (maxMiss < 0) return { reachable: false, maxMiss: 0, bestPercent, message: `Even attending all ${plural(remaining, 'class')} left, you would finish at ${bestPercent}%, below ${target}%. Talk to your teacher or department about the shortfall.` };
  const must = remaining - Math.min(maxMiss, remaining);
  return { reachable: true, maxMiss: Math.min(maxMiss, remaining), bestPercent, message: maxMiss >= remaining ? `You stay at ${target}% or above even if you miss all ${plural(remaining, 'class')} left.` : `Of the ${plural(remaining, 'class')} left, attend at least ${must}; you can miss ${maxMiss}.` };
}

// ---------- Grades ----------

/** The UGC 10-point letter grades. Universities differ, so grade points can also be typed as numbers. */
export const GRADE_POINTS: Record<string, number> = { O: 10, 'A+': 9, A: 8, 'B+': 7, B: 6, C: 5, P: 4, F: 0 };
export const GRADE_LETTERS = Object.keys(GRADE_POINTS);
export const GRADE_LIMITS = { maxCourses: 14, maxSemesters: 12, maxCredits: 40 } as const;

/** Grade points from "A+", "a+" or a number from 0 to 10. Null when it is neither. */
export function gradePoints(text: string): number | null {
  const t = text.trim().toUpperCase();
  if (!t) return null;
  if (t in GRADE_POINTS) return GRADE_POINTS[t]!;
  if (!/^\d+(\.\d+)?$/.test(t)) return null;
  const v = Number(t);
  return v >= 0 && v <= 10 ? v : null;
}

export interface CourseGrade {
  name?: string;
  credits: number;
  grade: string;
}

export interface SgpaResult {
  sgpa: number;
  credits: number;
  /** Σ credits × grade points */
  points: number;
  /** One line per course: "4 × 9 = 36". */
  working: string[];
}

const round2 = (v: number) => Math.round((v + Number.EPSILON) * 100) / 100;

/** SGPA = Σ(credits × grade points) ÷ Σ credits. Courses without a valid grade or credits are left out. */
export function sgpa(courses: readonly CourseGrade[]): SgpaResult | null {
  const rows = courses.map((c) => ({ ...c, gp: gradePoints(c.grade) })).filter((c): c is CourseGrade & { gp: number } => c.gp !== null && c.credits > 0);
  if (!rows.length) return null;
  const credits = rows.reduce((s, c) => s + c.credits, 0);
  const points = rows.reduce((s, c) => s + c.credits * c.gp, 0);
  return { sgpa: round2(points / credits), credits, points: round2(points), working: rows.map((c) => `${c.name?.trim() || 'Course'}: ${c.credits} × ${c.gp} = ${round2(c.credits * c.gp)}`) };
}

/** CGPA = Σ(SGPA × credits) ÷ Σ credits over the semesters. */
export function cgpa(semesters: readonly { sgpa: number; credits: number }[]): { cgpa: number; credits: number } | null {
  const rows = semesters.filter((s) => s.credits > 0 && s.sgpa >= 0);
  if (!rows.length) return null;
  const credits = rows.reduce((s, r) => s + r.credits, 0);
  return { cgpa: round2(rows.reduce((s, r) => s + r.sgpa * r.credits, 0) / credits), credits };
}

/** The SGPA needed over `nextCredits` to bring the CGPA to `target`. */
export function requiredSgpa(current: number, creditsDone: number, target: number, nextCredits: number): { needed: number; verdict: 'already' | 'possible' | 'impossible'; message: string } {
  const needed = round2((target * (creditsDone + nextCredits) - current * creditsDone) / nextCredits);
  if (needed > 10) return { needed, verdict: 'impossible', message: `That would need an SGPA of ${needed}, above the maximum of 10. A CGPA of ${target} is out of reach in one semester of ${nextCredits} credits; the highest possible is ${round2((current * creditsDone + 10 * nextCredits) / (creditsDone + nextCredits))}.` };
  if (needed <= 0) return { needed: 0, verdict: 'already', message: `Your CGPA stays at or above ${target} whatever you score in those ${nextCredits} credits.` };
  return { needed, verdict: 'possible', message: `You need an SGPA of at least ${needed} over the next ${nextCredits} credits to reach a CGPA of ${target}.` };
}

export const PERCENT_RULES = [
  { id: 'x95', label: 'CGPA × 9.5', apply: (c: number) => c * 9.5 },
  { id: 'minus075', label: '(CGPA − 0.75) × 10', apply: (c: number) => (c - 0.75) * 10 },
  { id: 'x10', label: 'CGPA × 10', apply: (c: number) => c * 10 },
] as const;
export type PercentRuleId = (typeof PERCENT_RULES)[number]['id'];

export function toPercent(c: number, rule: PercentRuleId): number {
  return Math.max(0, Math.min(100, round2(PERCENT_RULES.find((r) => r.id === rule)!.apply(c))));
}
