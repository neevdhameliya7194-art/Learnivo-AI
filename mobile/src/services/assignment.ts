/**
 * Assignment guide and written-answer practice.
 *
 * AI is used for three things only: a plan (outline + research plan), feedback on the
 * student's own draft against the marking scheme, and marking a practice answer. Each is
 * one request from the daily allowance. Without AI there are honest offline paths: an
 * outline template from the marking scheme, draft checks, and a key-word check for
 * written answers, each labelled "not AI". Nothing here writes assignment text.
 */
import { aiContext } from '@learnivo/shared';
import {
  DEFAULT_ASSIGNMENT_RUBRIC,
  keyPointCoverage,
  offlineOutline,
  parseRubric,
  reconcileRubricFeedback,
  reconcileWrittenMark,
  type AiAssignmentPlan,
  type AiRubricFeedback,
  type AiWrittenMark,
  type AssignmentRequest,
  type WrittenMarkRequest,
} from '@learnivo/shared';
import { getState } from '@/stores/db';
import type { AssignmentRec, WrittenPractice } from '@/types/models';
import { uuid } from '@/utils/ids';
import { ApiError, postJson } from './api';
import { awardXp, logSession, todayKey } from './learning';

type Meta = { provider: string; model: string; remainingToday?: number };

/** Self-check items shown under the draft. Keys are stored, so keep them stable. */
export const SELF_CHECKS = [
  { key: 'own_words', label: 'I wrote this in my own words' },
  { key: 'cited', label: 'Every idea, figure and quote from a source is cited' },
  { key: 'sources_read', label: 'I found and read each source myself' },
  { key: 'facts', label: 'I checked my facts, units and calculations' },
  { key: 'format', label: 'I followed the formatting and length instructions' },
  { key: 'proofread', label: 'I proofread it once out loud' },
] as const;

const newId = () => uuid().replace(/-/g, '').slice(0, 10);

/** Cheap fingerprint so the app can tell when feedback is about an older version of the draft. */
export function draftHash(text: string): string {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return `${text.length}-${(h >>> 0).toString(36)}`;
}

export interface NewAssignment {
  title: string;
  brief: string;
  rubricText: string;
  wordTarget?: number | null;
  due?: string | null;
  subjectId?: string | null;
}

export function createAssignment(input: NewAssignment): AssignmentRec {
  const parsed = parseRubric(input.rubricText);
  return getState().create('assignments', {
    title: input.title.trim(),
    brief: input.brief.trim(),
    rubric: parsed.length ? parsed : DEFAULT_ASSIGNMENT_RUBRIC,
    rubricSource: parsed.length ? 'given' : 'general',
    wordTarget: input.wordTarget ?? null,
    due: input.due ?? null,
    subjectId: input.subjectId ?? null,
    taskId: null,
    outline: [],
    plan: null,
    planOrigin: null,
    planProvider: null,
    draft: '',
    checklist: {},
    feedback: null,
  });
}

function academic() {
  const p = getState().profile;
  const a = aiContext(p);
  return a.branch || a.year ? a : undefined;
}

export interface StepResult {
  status: 'ai' | 'offline';
  message: string;
}

/** Plan with AI; when AI is unavailable, an outline built from the marking scheme (labelled). */
export async function planAssignment(id: string, signal?: AbortSignal): Promise<StepResult> {
  const s = getState();
  const a = s.data.assignments[id];
  if (!a) throw new Error('Assignment not found');
  const req: AssignmentRequest = {
    action: 'plan',
    requestId: uuid(),
    title: a.title,
    brief: a.brief,
    wordTarget: a.wordTarget ?? undefined,
    rubric: a.rubricSource === 'given' ? a.rubric : undefined,
    academic: academic(),
  };
  try {
    const res = await postJson<{ data: AiAssignmentPlan; meta: Meta }>('/api/ai/assignment', req, signal);
    const d = res.data;
    s.update('assignments', id, {
      outline: d.outline.map((o) => ({ id: newId(), heading: o.heading, purpose: o.purpose, points: o.points, ...(o.words ? { words: o.words } : {}) })),
      plan: { researchQuestions: d.researchQuestions, searchTerms: d.searchTerms, sourceTypes: d.sourceTypes, pitfalls: d.pitfalls },
      planOrigin: 'ai',
      planProvider: res.meta.provider,
    });
    logSession('assignment', 5);
    return { status: 'ai', message: `Plan made by ${res.meta.provider}` };
  } catch (e) {
    if (signal?.aborted || !(e instanceof ApiError && e.aiUnavailable)) throw e;
    s.update('assignments', id, { outline: offlineOutline(a.rubric, a.wordTarget ?? undefined, newId), plan: null, planOrigin: 'offline', planProvider: null });
    return { status: 'offline', message: `${e.message} An outline was built from your marking scheme on this device instead (not AI).` };
  }
}

export function saveDraft(id: string, draft: string) {
  getState().update('assignments', id, { draft });
}

/** AI feedback on the student's draft. There is no offline version: it would only pretend. */
export async function reviewDraft(id: string, signal?: AbortSignal): Promise<{ xp: number; provider: string }> {
  const s = getState();
  const a = s.data.assignments[id];
  if (!a) throw new Error('Assignment not found');
  const req: AssignmentRequest = {
    action: 'feedback',
    requestId: uuid(),
    title: a.title,
    brief: a.brief,
    wordTarget: a.wordTarget ?? undefined,
    rubric: a.rubric,
    draft: a.draft,
    academic: academic(),
  };
  const res = await postJson<{ data: AiRubricFeedback; meta: Meta }>('/api/ai/assignment', req, signal);
  const fb = reconcileRubricFeedback(res.data, a.rubric, a.draft);
  s.update('assignments', id, { feedback: { ...fb, provider: res.meta.provider, at: new Date().toISOString(), draftHash: draftHash(a.draft) } });
  logSession('assignment', 15);
  // At most once a day per assignment, so asking again doesn't farm XP.
  return { xp: awardXp('session', `assignment:${id}:${todayKey()}`), provider: res.meta.provider };
}

/** Adds the deadline to the planner once; later calls return the existing task. */
export function addAssignmentToPlanner(id: string): { created: boolean } {
  const s = getState();
  const a = s.data.assignments[id];
  if (!a?.due) throw new Error('Add a due date first.');
  if (a.taskId && s.data.tasks[a.taskId] && !s.data.tasks[a.taskId]!.deletedAt) return { created: false };
  const task = s.create('tasks', { title: `Submit: ${a.title}`, subjectId: a.subjectId ?? null, due: a.due, dueTime: null, estMinutes: 60, priority: 3, done: false, kind: 'task', reminderId: null });
  s.update('assignments', id, { taskId: task.id });
  return { created: true };
}

/** The plan as Markdown, for the student's own notes or to print. */
export function assignmentPlanMarkdown(a: AssignmentRec): string {
  const lines = [`# ${a.title}`, ''];
  if (a.due) lines.push(`Due: ${a.due}`);
  if (a.wordTarget) lines.push(`Length: about ${a.wordTarget} words`);
  lines.push('', '## Marking scheme', '', ...a.rubric.map((r) => `- ${r.name} — ${r.maxMarks} marks${r.description ? ` (${r.description})` : ''}`), '');
  if (a.outline.length) {
    lines.push(`## Outline${a.planOrigin === 'offline' ? ' (template, not AI)' : ''}`, '');
    for (const o of a.outline) {
      lines.push(`### ${o.heading}${o.words ? ` (~${o.words} words)` : ''}`, '', `_${o.purpose}_`, '', ...o.points.map((p) => `- ${p}`), '');
    }
  }
  if (a.plan) {
    if (a.plan.researchQuestions.length) lines.push('## Research questions', '', ...a.plan.researchQuestions.map((q) => `- ${q}`), '');
    if (a.plan.searchTerms.length) lines.push('## Search terms', '', ...a.plan.searchTerms.map((q) => `- ${q}`), '');
    if (a.plan.sourceTypes.length) lines.push('## Kinds of sources to look for', '', ...a.plan.sourceTypes.map((q) => `- ${q}`), '');
    if (a.plan.pitfalls.length) lines.push('## Watch out for', '', ...a.plan.pitfalls.map((q) => `- ${q}`), '');
  }
  lines.push('---', 'Find, read and cite real sources yourself. Learnivo does not suggest specific references.');
  return lines.join('\n');
}

// ---------- Written answers ----------

/** One point per line; bullets and numbering are removed. */
export function parseKeyPoints(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/^\s*(?:[-*•·]|\d+[.)])\s*/, '').trim())
    .filter((l) => l.length >= 2)
    .slice(0, 15);
}

export function createWritten(input: { question: string; maxMarks: number; keyPointsText: string; subjectId?: string | null }): WrittenPractice {
  return getState().create('written', {
    question: input.question.trim(),
    maxMarks: input.maxMarks,
    keyPoints: parseKeyPoints(input.keyPointsText),
    subjectId: input.subjectId ?? null,
    answer: '',
    attempts: 0,
    result: null,
  });
}

/**
 * Marks the saved answer. AI first; without AI, a key-word check if the student gave
 * marking points. Without either, explains what is needed instead of guessing.
 */
export async function markWritten(id: string, signal?: AbortSignal): Promise<{ status: 'ai' | 'offline'; xp: number; message: string }> {
  const s = getState();
  const w = s.data.written[id];
  if (!w) throw new Error('Practice question not found');
  if (!w.answer.trim()) throw new Error('Write your answer first.');
  const req: WrittenMarkRequest = { requestId: uuid(), question: w.question, maxMarks: w.maxMarks, keyPoints: w.keyPoints.length ? w.keyPoints : undefined, answer: w.answer };
  let status: 'ai' | 'offline' = 'ai';
  let message: string;
  try {
    const res = await postJson<{ data: AiWrittenMark; meta: Meta }>('/api/ai/written', req, signal);
    s.update('written', id, { result: { ...reconcileWrittenMark(res.data, w.maxMarks), provider: res.meta.provider, at: new Date().toISOString() }, attempts: w.attempts + 1 });
    message = `Marked by ${res.meta.provider}`;
  } catch (e) {
    if (signal?.aborted || !(e instanceof ApiError && e.aiUnavailable)) throw e;
    if (!w.keyPoints.length) throw new Error(`${e.message} To check your answer without AI, add the marking points you expect (one per line).`);
    s.update('written', id, { result: { ...keyPointCoverage(w.keyPoints, w.answer, w.maxMarks), provider: null, at: new Date().toISOString() }, attempts: w.attempts + 1 });
    status = 'offline';
    message = `${e.message} Checked offline against your key points instead (not AI).`;
  }
  logSession('written', 10);
  return { status, message, xp: awardXp('session', `written:${id}:${todayKey()}`) };
}
