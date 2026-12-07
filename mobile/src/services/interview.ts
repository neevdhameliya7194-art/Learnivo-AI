/**
 * Mock interview with the AI interviewer (Placement Prep). The transcript lives in an `interviews`
 * record on the device (synced when signed in). Each interviewer turn and the final scorecard are
 * one AI request; the app decides when the interview ends, so it can never run longer than chosen.
 */
import {
  type AiInterviewReport,
  type AiInterviewTurn,
  INTERVIEW_TOPICS,
  interviewComplete,
  interviewEarnsXp,
  type InterviewTopicId,
  mainQuestionsAsked,
  MOCK_INTERVIEW_LIMITS,
  type MockInterviewRequest,
  SKIPPED_ANSWER,
} from '@learnivo/shared';
import { getState, live } from '@/stores/db';
import type { InterviewRec } from '@/types/models';
import { nowIso, uuid } from '@/utils/ids';
import { ApiError, postJson } from './api';
import { awardXp, logSession, recordEvidence, topicKeyFor } from './learning';

export class InterviewError extends Error {}

const topicName = (id: InterviewTopicId) => INTERVIEW_TOPICS.find((t) => t.id === id)?.name ?? id;
const SHORT: Record<InterviewTopicId, string> = { oop: 'OOP', dbms: 'DBMS', os: 'OS', cn: 'Networks', dsa: 'DSA', hr: 'HR' };

export function getInterview(id: string): InterviewRec | undefined {
  return live(getState().data.interviews).find((i) => i.id === id);
}

function must(id: string): InterviewRec {
  const rec = getInterview(id);
  if (!rec) throw new InterviewError('This interview was not found.');
  return rec;
}

function save(id: string, patch: Partial<InterviewRec>): InterviewRec {
  const rec = getState().update('interviews', id, patch);
  if (!rec) throw new InterviewError('This interview was not found.');
  return rec;
}

export function startInterview(opts: { topics: InterviewTopicId[]; questionCount: number; role?: string }): InterviewRec {
  if (!opts.topics.length) throw new InterviewError('Choose at least one topic.');
  const names = opts.topics.map((t) => SHORT[t]);
  return getState().create('interviews', {
    title: names.length > 3 ? `${names.slice(0, 3).join(', ')} +${names.length - 3}` : names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]!,
    topics: opts.topics,
    questionCount: opts.questionCount,
    role: opts.role?.trim().slice(0, 120) || null,
    turns: [],
    status: 'active',
    report: null,
  });
}

/** What the interview needs next: an interviewer question, the student's answer, or the scorecard. */
export function nextStep(rec: InterviewRec): 'question' | 'answer' | 'report' | 'done' {
  if (rec.status === 'done') return 'done';
  const n = rec.scoredQuestions ?? rec.questionCount;
  if (interviewComplete(rec.turns, n)) return 'report';
  return rec.turns.at(-1)?.role === 'interviewer' ? 'answer' : 'question';
}

function request(rec: InterviewRec, phase: 'turn' | 'report'): MockInterviewRequest {
  return {
    requestId: uuid(),
    phase,
    topics: rec.topics,
    questionCount: phase === 'report' ? (rec.scoredQuestions ?? rec.questionCount) : rec.questionCount,
    ...(rec.role ? { role: rec.role } : {}),
    turns: rec.turns.map(({ role, text, kind, topic }) => ({ role, text, ...(kind ? { kind } : {}), ...(topic ? { topic } : {}) })),
  };
}

function friendly(e: unknown): never {
  if (e instanceof ApiError) {
    if (e.code === 'cancelled') throw e;
    if (e.code === 'network_error') throw new ApiError('The interviewer needs an internet connection. Your answers so far are saved; continue when you are back online.', e.code, e.status);
    if (e.code === 'no_private_provider') throw new ApiError('No AI service approved for private answers is set up on this server, so nothing was sent.', e.code, e.status);
  }
  throw e;
}

/** Asks the AI interviewer for the next question and saves it. */
export async function askNext(id: string, signal?: AbortSignal): Promise<InterviewRec> {
  const rec = must(id);
  if (nextStep(rec) !== 'question') return rec;
  let res: { data: AiInterviewTurn; meta: { provider: string } };
  try {
    res = await postJson<{ data: AiInterviewTurn; meta: { provider: string } }>('/api/ai/interview', request(rec, 'turn'), signal, 60_000);
  } catch (e) {
    friendly(e);
  }
  const t = res.data;
  const fresh = must(id);
  return save(id, { turns: [...fresh.turns, { role: 'interviewer', text: t.question.trim(), kind: t.kind, topic: t.topic, reply: t.reply.trim(), at: nowIso() }] });
}

/** Saves the student's answer (or a skip) to the current question. */
export function answer(id: string, text: string | null): InterviewRec {
  const rec = must(id);
  if (nextStep(rec) !== 'answer') throw new InterviewError('There is no question waiting for an answer.');
  const clean = text === null ? SKIPPED_ANSWER : text.trim().slice(0, MOCK_INTERVIEW_LIMITS.answerChars);
  if (!clean) throw new InterviewError('Type or say your answer first, or tap Skip.');
  return save(id, { turns: [...rec.turns, { role: 'candidate', text: clean, at: nowIso() }] });
}

/** Ends early: the scorecard covers only the main questions asked so far. An open question counts as skipped. */
export function endEarly(id: string): InterviewRec {
  let rec = must(id);
  if (rec.status === 'done') return rec;
  if (rec.turns.at(-1)?.role === 'interviewer') rec = answer(id, null);
  const asked = mainQuestionsAsked(rec.turns);
  if (!asked) throw new InterviewError('Answer at least one question before asking for feedback.');
  return save(id, { scoredQuestions: asked });
}

/**
 * Gets the scorecard, then records the results: a learning session, +100 XP once (when at least
 * half the questions were answered) and Knowledge DNA evidence for technical topics.
 */
export async function finish(id: string, signal?: AbortSignal): Promise<{ rec: InterviewRec; xp: number }> {
  const rec = must(id);
  if (nextStep(rec) !== 'report') return { rec, xp: 0 };
  let res: { data: AiInterviewReport; meta: { provider: string } };
  try {
    res = await postJson<{ data: AiInterviewReport; meta: { provider: string } }>('/api/ai/interview', request(rec, 'report'), signal, 90_000);
  } catch (e) {
    friendly(e);
  }
  const n = rec.scoredQuestions ?? rec.questionCount;
  const done = save(id, { status: 'done', report: { ...res.data, provider: res.meta.provider, at: nowIso() } });
  let xp = logSession('placement', Math.max(5, n * 3));
  if (interviewEarnsXp(rec.turns, n)) xp += awardXp('mock_exam', `interview:${id}`);
  // Main question number → topic, for evidence on technical topics (HR answers are not "mastery").
  const topics = rec.turns.filter((t) => t.role === 'interviewer' && t.kind === 'main').map((t) => t.topic);
  for (const q of res.data.questions) {
    const topic = topics[q.number - 1];
    if (!topic || topic === 'hr' || q.verdict === 'unanswered') continue;
    xp += recordEvidence(topicKeyFor(null, topicName(topic)), q.verdict !== 'weak', 'practice', { difficulty: 2 });
  }
  return { rec: done, xp };
}

/** The question each scorecard entry refers to, with the student's answers to it and its follow-up. */
export function questionThread(rec: InterviewRec, number: number): { question: string; answers: string[]; followUps: string[] } {
  let n = 0;
  const out = { question: '', answers: [] as string[], followUps: [] as string[] };
  for (const t of rec.turns) {
    if (t.role === 'interviewer') {
      if (t.kind === 'main') n += 1;
      if (n === number && t.kind === 'main') out.question = t.text;
      else if (n === number) out.followUps.push(t.text);
    } else if (n === number) out.answers.push(t.text);
  }
  return out;
}
