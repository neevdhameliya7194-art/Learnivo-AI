/**
 * Progress report a student can share with a parent or teacher. Built entirely on the device from
 * records the app already keeps (study sessions, quiz attempts, mock exams, flashcard reviews,
 * mastery evidence, tasks); nothing is sent anywhere until the student shares it.
 *
 * Mastery follows Knowledge DNA (mastery.ts): a topic without enough answers is reported as
 * "not enough answers yet", never as low mastery.
 */
import { addDaysToKey, localDateKey } from './dates';
import { computeAllMastery, MIN_ATTEMPTS, type EvidenceEvent, type MasteryResult } from './mastery';
import { recallRate, type Rating } from './srs';

export const REPORT_PERIODS = [7, 30] as const;
export type ReportPeriod = (typeof REPORT_PERIODS)[number];

/** A topic counts as needing work below this estimate (same line the recommendations use for weak foundations). */
export const NEEDS_WORK_BELOW = 0.6;
/** A measured topic counts as improving when its estimate rose by at least this much over the period. */
export const IMPROVED_BY = 0.05;
/** Deadlines this many days ahead are listed. */
export const DEADLINE_DAYS = 14;
const LIST_MAX = 8;

export interface ReportInput {
  now: Date;
  timeZone: string;
  days: ReportPeriod;
  studentName?: string | null;
  sessions: readonly { minutes: number; day: string }[];
  attempts: readonly { quizId: string; percent: number; correct: number; total: number; at: string }[];
  /** Quiz titles by id; attempts of deleted quizzes still count but show as "Quiz". */
  quizTitles: Readonly<Record<string, string>>;
  mocks: readonly { title: string; status: 'active' | 'submitted'; submittedAt?: string | null; result?: { percent: number; correct: number; wrong: number; skipped: number } | null }[];
  reviews: readonly { rating: Rating; at: string }[];
  evidence: readonly EvidenceEvent[];
  streak: { current: number; best: number };
  tasks: readonly { title: string; due?: string | null; dueTime?: string | null; done: boolean; kind: 'task' | 'revision' | 'exam' }[];
  /** Turns a mastery topic key into a readable name. */
  topicLabel?: (topicKey: string) => string;
}

export interface ReportScore {
  title: string;
  percent: number;
  detail: string;
  day: string;
}

export interface ReportTopic {
  name: string;
  /** Estimate now, 0–100. */
  now: number;
  /** Estimate at the start of the period, 0–100; null when there was not enough evidence then. */
  before: number | null;
  answers: number;
}

export interface ProgressReport {
  studentName: string | null;
  days: ReportPeriod;
  from: string;
  to: string;
  timeZone: string;
  studyMinutes: number;
  sessions: number;
  activeDays: number;
  quizzes: { count: number; average: number | null; items: ReportScore[] };
  mocks: { count: number; average: number | null; items: ReportScore[] };
  cardsReviewed: number;
  /** Percent of reviews not rated "again"; null with fewer than 10 reviews. */
  recallPercent: number | null;
  streak: { current: number; best: number };
  improving: ReportTopic[];
  needsWork: ReportTopic[];
  /** Topics practised in the period that still have too few answers for an estimate. */
  notEnoughData: { name: string; answers: number }[];
  deadlines: { title: string; due: string; dueTime: string | null; kind: 'task' | 'revision' | 'exam' }[];
  hasActivity: boolean;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/** "2026-12-17" → "17 Dec 2026" (fixed English format, so the report reads the same on every device). */
export function reportDate(key: string, withYear = true): string {
  const [y, m, d] = key.split('-').map(Number);
  if (!y || !m || !d) return key;
  return `${d} ${MONTHS[m - 1] ?? ''}${withYear ? ` ${y}` : ''}`;
}

/** 200 → "3 h 20 min". */
export function reportMinutes(min: number): string {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
}

const pct = (n: number) => Math.round(n * 100);
const average = (xs: number[]) => (xs.length ? Math.round(xs.reduce((s, x) => s + x, 0) / xs.length) : null);

export function buildProgressReport(input: ReportInput): ProgressReport {
  const { now, timeZone: tz, days } = input;
  const label = input.topicLabel ?? ((k: string) => k);
  const to = localDateKey(now, tz);
  const from = addDaysToKey(to, -(days - 1));
  const dayOf = (iso: string) => {
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? null : localDateKey(d, tz);
  };
  const inPeriod = (day: string | null): day is string => !!day && day >= from && day <= to;

  const sessions = input.sessions.filter((s) => inPeriod(s.day));
  const studyMinutes = sessions.reduce((m, s) => m + Math.max(0, s.minutes), 0);
  const activeDays = new Set(sessions.map((s) => s.day)).size;

  const attempts = input.attempts
    .map((a) => ({ a, day: dayOf(a.at) }))
    .filter((x): x is { a: (typeof input.attempts)[number]; day: string } => inPeriod(x.day))
    .sort((x, y) => y.a.at.localeCompare(x.a.at));
  const quizItems: ReportScore[] = attempts.map(({ a, day }) => ({ title: input.quizTitles[a.quizId] ?? 'Quiz', percent: Math.round(a.percent), detail: `${a.correct}/${a.total} correct`, day }));

  const mocks = input.mocks
    .filter((m) => m.status === 'submitted' && m.result && m.submittedAt)
    .map((m) => ({ m, day: dayOf(m.submittedAt!) }))
    .filter((x): x is { m: (typeof input.mocks)[number]; day: string } => inPeriod(x.day))
    .sort((x, y) => y.m.submittedAt!.localeCompare(x.m.submittedAt!));
  const mockItems: ReportScore[] = mocks.map(({ m, day }) => ({
    title: m.title,
    percent: Math.round(m.result!.percent),
    detail: `${m.result!.correct} right, ${m.result!.wrong} wrong, ${m.result!.skipped} skipped`,
    day,
  }));

  const reviews = input.reviews.filter((r) => inPeriod(dayOf(r.at)));
  const recall = recallRate(reviews, now, days + 1);

  // Mastery now, and as it stood when the period began (evidence from before it only).
  const evidence = input.evidence.map((e) => ({ ...e }));
  const startInstant = new Date(now.getTime() - days * 86_400_000);
  const nowResults = computeAllMastery(evidence, now);
  const beforeResults = new Map<string, MasteryResult>(computeAllMastery(evidence.filter((e) => { const d = dayOf(e.at); return !!d && d < from; }), startInstant).map((r) => [r.topicKey, r]));
  const practised = new Set(evidence.filter((e) => inPeriod(dayOf(e.at))).map((e) => e.topicKey));

  const improving: ReportTopic[] = [];
  const needsWork: ReportTopic[] = [];
  const notEnoughData: { name: string; answers: number }[] = [];
  for (const r of nowResults) {
    const before = beforeResults.get(r.topicKey);
    const beforeValue = before && before.status === 'measured' && before.mastery !== null ? before.mastery : null;
    if (r.status !== 'measured' || r.mastery === null) {
      if (practised.has(r.topicKey)) notEnoughData.push({ name: label(r.topicKey), answers: r.attempts });
      continue;
    }
    const topic: ReportTopic = { name: label(r.topicKey), now: pct(r.mastery), before: beforeValue === null ? null : pct(beforeValue), answers: r.attempts };
    if (r.mastery < NEEDS_WORK_BELOW) needsWork.push(topic);
    else if (practised.has(r.topicKey) && (beforeValue === null || r.mastery - beforeValue >= IMPROVED_BY)) improving.push(topic);
  }
  improving.sort((a, b) => b.now - (b.before ?? 0) - (a.now - (a.before ?? 0)) || a.name.localeCompare(b.name));
  needsWork.sort((a, b) => a.now - b.now || a.name.localeCompare(b.name));
  notEnoughData.sort((a, b) => b.answers - a.answers || a.name.localeCompare(b.name));

  const horizon = addDaysToKey(to, DEADLINE_DAYS);
  const deadlines = input.tasks
    .filter((t): t is typeof t & { due: string } => !t.done && !!t.due && t.due >= to && t.due <= horizon)
    .sort((a, b) => a.due.localeCompare(b.due) || (a.dueTime ?? '99').localeCompare(b.dueTime ?? '99') || a.title.localeCompare(b.title))
    .slice(0, LIST_MAX)
    .map((t) => ({ title: t.title, due: t.due, dueTime: t.dueTime ?? null, kind: t.kind }));

  return {
    studentName: input.studentName?.trim() || null,
    days,
    from,
    to,
    timeZone: tz,
    studyMinutes,
    sessions: sessions.length,
    activeDays,
    quizzes: { count: quizItems.length, average: average(quizItems.map((q) => q.percent)), items: quizItems.slice(0, LIST_MAX) },
    mocks: { count: mockItems.length, average: average(mockItems.map((q) => q.percent)), items: mockItems.slice(0, LIST_MAX) },
    cardsReviewed: reviews.length,
    recallPercent: recall ? recall.percent : null,
    streak: { current: input.streak.current, best: input.streak.best },
    improving: improving.slice(0, LIST_MAX),
    needsWork: needsWork.slice(0, LIST_MAX),
    notEnoughData: notEnoughData.slice(0, LIST_MAX),
    deadlines,
    hasActivity: sessions.length > 0 || quizItems.length > 0 || mockItems.length > 0 || reviews.length > 0,
  };
}

export const REPORT_PRIVACY_LINE = 'This report stays on your device until you share it.';
const METHOD_LINE = `Topic estimates come from quiz and flashcard answers (at least ${MIN_ATTEMPTS} per topic, recent answers count more). They are a guide for revision, not a grade.`;

interface Section {
  heading: string;
  lines: string[];
}

const KIND_LABEL = { task: 'Task', revision: 'Revision', exam: 'Exam' } as const;

function sections(r: ProgressReport): Section[] {
  const out: Section[] = [];
  out.push({
    heading: 'Study time',
    lines: [
      r.sessions ? `${reportMinutes(r.studyMinutes)} over ${r.sessions} session${r.sessions === 1 ? '' : 's'}, on ${r.activeDays} of ${r.days} days` : 'No study sessions recorded in this period.',
      `Streak: ${r.streak.current} day${r.streak.current === 1 ? '' : 's'} (best ${r.streak.best})`,
    ],
  });
  const scoreLines = (items: ReportScore[]) => items.map((q) => `${q.title}: ${q.percent}% (${q.detail}), ${reportDate(q.day, false)}`);
  out.push({
    heading: 'Quizzes',
    lines: r.quizzes.count
      ? [`${r.quizzes.count} taken, average ${r.quizzes.average}%`, ...scoreLines(r.quizzes.items), ...(r.quizzes.count > r.quizzes.items.length ? [`and ${r.quizzes.count - r.quizzes.items.length} more`] : [])]
      : ['No quizzes taken in this period.'],
  });
  if (r.mocks.count) {
    out.push({ heading: 'Mock exams', lines: [`${r.mocks.count} taken, average ${r.mocks.average}%`, ...scoreLines(r.mocks.items), ...(r.mocks.count > r.mocks.items.length ? [`and ${r.mocks.count - r.mocks.items.length} more`] : [])] });
  }
  out.push({
    heading: 'Flashcards',
    lines: [r.cardsReviewed ? `${r.cardsReviewed} card review${r.cardsReviewed === 1 ? '' : 's'}${r.recallPercent !== null ? `, remembered ${r.recallPercent}% of the time` : ''}` : 'No flashcards reviewed in this period.'],
  });
  const topicLine = (t: ReportTopic) => `${t.name}: ${t.before === null ? `${t.now}% (first estimate)` : `${t.before}% → ${t.now}%`}, ${t.answers} answers`;
  out.push({ heading: 'Topics improving', lines: r.improving.length ? r.improving.map(topicLine) : ['None measured as improving in this period.'] });
  out.push({ heading: 'Topics that need more work', lines: r.needsWork.length ? r.needsWork.map((t) => `${t.name}: ${t.now}%, ${t.answers} answers`) : ['None measured below 60%.'] });
  if (r.notEnoughData.length) {
    out.push({ heading: 'Practised, but not enough answers yet to estimate', lines: r.notEnoughData.map((t) => `${t.name}: ${t.answers} answer${t.answers === 1 ? '' : 's'} so far`) });
  }
  out.push({
    heading: `Upcoming deadlines (next ${DEADLINE_DAYS} days)`,
    lines: r.deadlines.length ? r.deadlines.map((d) => `${reportDate(d.due, false)}${d.dueTime ? ` ${d.dueTime}` : ''}: ${d.title} (${KIND_LABEL[d.kind]})`) : ['None in the planner.'],
  });
  return out;
}

function title(r: ProgressReport): string {
  return `Learnivo progress report${r.studentName ? ` for ${r.studentName}` : ''}`;
}

function periodLine(r: ProgressReport): string {
  return `Last ${r.days} days: ${reportDate(r.from)} to ${reportDate(r.to)} (${r.timeZone})`;
}

/** Plain text for a share sheet, a chat message or a .txt file. */
export function reportText(r: ProgressReport): string {
  const lines = [title(r), periodLine(r), ''];
  for (const s of sections(r)) {
    lines.push(s.heading.toUpperCase());
    for (const l of s.lines) lines.push(`- ${l}`);
    lines.push('');
  }
  lines.push(METHOD_LINE, REPORT_PRIVACY_LINE, `Made with Learnivo AI on ${reportDate(r.to)}.`);
  return lines.join('\n');
}

const escapeHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');

/** A self-contained printable page (no scripts, no external files). Everything the student typed is escaped. */
export function reportHtml(r: ProgressReport): string {
  const body = sections(r)
    .map((s) => `<section><h2>${escapeHtml(s.heading)}</h2><ul>${s.lines.map((l) => `<li>${escapeHtml(l)}</li>`).join('')}</ul></section>`)
    .join('\n');
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(title(r))}</title>
<style>
body{font-family:system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#0B1325;max-width:720px;margin:24px auto;padding:0 16px;line-height:1.5}
h1{font-size:22px;margin:0 0 4px}h2{font-size:16px;margin:20px 0 6px;color:#087E70}
.period{color:#475569;margin:0 0 12px}ul{margin:0;padding-left:20px}li{margin:2px 0}
footer{margin-top:24px;font-size:13px;color:#475569;border-top:1px solid #CBD5E1;padding-top:8px}
@media print{body{margin:0}}
</style>
</head>
<body>
<h1>${escapeHtml(title(r))}</h1>
<p class="period">${escapeHtml(periodLine(r))}</p>
${body}
<footer><p>${escapeHtml(METHOD_LINE)}</p><p>${escapeHtml(REPORT_PRIVACY_LINE)} Made with Learnivo AI on ${escapeHtml(reportDate(r.to))}. To keep a PDF, use your browser's Print and choose Save as PDF.</p></footer>
</body>
</html>
`;
}
