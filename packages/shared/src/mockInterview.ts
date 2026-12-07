/**
 * Mock interview with an AI interviewer (Placement Prep): the interviewer asks one question at a
 * time, may ask one follow-up on an answer, and at the end writes a practice scorecard.
 *
 * Each interviewer turn and the final scorecard are one AI request each. The app decides when the
 * interview ends (after the chosen number of main questions), so the model cannot run it longer.
 * Scores are practice feedback, never a hiring prediction.
 */
import { z } from 'zod';
import { INTERVIEW_TOPICS, type InterviewTopicId } from './placement';

export const MOCK_INTERVIEW_LIMITS = {
  /** Main questions (follow-ups come on top, at most one per main question). */
  questionCounts: [3, 5, 8] as const,
  answerChars: 2500,
  turnChars: 700,
  /** At most this much of the conversation is sent with each request (older turns are shortened). */
  transcriptChars: 12_000,
  maxTurns: 40,
} as const;

const TOPIC_IDS = INTERVIEW_TOPICS.map((t) => t.id) as [InterviewTopicId, ...InterviewTopicId[]];
export const InterviewTopicSchema = z.enum(TOPIC_IDS);

export const InterviewTurnSchema = z.object({
  role: z.enum(['interviewer', 'candidate']),
  text: z.string().max(MOCK_INTERVIEW_LIMITS.answerChars),
  /** Interviewer turns only. */
  kind: z.enum(['main', 'followup']).optional(),
  topic: InterviewTopicSchema.optional(),
});
export type InterviewTurn = z.infer<typeof InterviewTurnSchema>;

export const MockInterviewRequestSchema = z.object({
  requestId: z.string().min(8).max(64),
  phase: z.enum(['turn', 'report']),
  topics: z.array(InterviewTopicSchema).min(1).max(TOPIC_IDS.length),
  questionCount: z.number().int().min(1).max(Math.max(...MOCK_INTERVIEW_LIMITS.questionCounts)),
  /** Optional target, e.g. "product company, SDE intern"; untrusted text. */
  role: z.string().max(120).optional(),
  turns: z.array(InterviewTurnSchema).max(MOCK_INTERVIEW_LIMITS.maxTurns),
});
export type MockInterviewRequest = z.infer<typeof MockInterviewRequestSchema>;

export const AiInterviewTurnSchema = z.object({
  /** A short, neutral reaction to the last answer (no marks, no model answer); empty for the first question. */
  reply: z.string().max(400).default(''),
  question: z.string().min(5).max(MOCK_INTERVIEW_LIMITS.turnChars),
  kind: z.enum(['main', 'followup']),
  topic: InterviewTopicSchema,
});
export type AiInterviewTurn = z.infer<typeof AiInterviewTurnSchema>;

export const COMPETENCIES = [
  { id: 'accuracy', name: 'Technical accuracy' },
  { id: 'depth', name: 'Depth and examples' },
  { id: 'clarity', name: 'Clarity and structure' },
  { id: 'reasoning', name: 'Reasoning under follow-up' },
] as const;
export type CompetencyId = (typeof COMPETENCIES)[number]['id'];

export const AiInterviewReportSchema = z.object({
  competencies: z
    .array(z.object({ id: z.enum(['accuracy', 'depth', 'clarity', 'reasoning']), score: z.number().int().min(1).max(5), comment: z.string().min(3).max(400) }))
    .length(COMPETENCIES.length),
  questions: z
    .array(
      z.object({
        /** 1-based number of the main question. */
        number: z.number().int().min(1).max(20),
        verdict: z.enum(['strong', 'adequate', 'weak', 'unanswered']),
        feedback: z.string().min(3).max(600),
        /** Points a strong answer would cover. */
        idealPoints: z.array(z.string().min(2).max(300)).min(1).max(6),
      }),
    )
    .min(1)
    .max(20),
  strengths: z.array(z.string().min(3).max(300)).max(4).default([]),
  improvements: z.array(z.string().min(3).max(300)).max(5).default([]),
  summary: z.string().min(10).max(800),
});
export type AiInterviewReport = z.infer<typeof AiInterviewReportSchema>;

export const SKIPPED_ANSWER = '(The candidate skipped this question.)';

/** How many main questions the interviewer has asked so far. */
export function mainQuestionsAsked(turns: readonly InterviewTurn[]): number {
  return turns.filter((t) => t.role === 'interviewer' && t.kind === 'main').length;
}

/** Whether the last interviewer turn was a follow-up (then the next must be a new main question). */
export function lastWasFollowUp(turns: readonly InterviewTurn[]): boolean {
  const last = [...turns].reverse().find((t) => t.role === 'interviewer');
  return last?.kind === 'followup';
}

/** True when the candidate has answered the last question and every main question has been asked. */
export function interviewComplete(turns: readonly InterviewTurn[], questionCount: number): boolean {
  return mainQuestionsAsked(turns) >= questionCount && turns.at(-1)?.role === 'candidate';
}

/** Checks a proposed interviewer turn against the setup and the rules the app enforces. */
export function acceptInterviewTurn(t: AiInterviewTurn, req: Pick<MockInterviewRequest, 'topics' | 'questionCount' | 'turns'>): boolean {
  if (!req.topics.includes(t.topic)) return false;
  const asked = mainQuestionsAsked(req.turns);
  if (t.kind === 'followup') {
    // A follow-up needs an answer to follow up on, and only one in a row; a skipped answer gets none.
    const last = req.turns.at(-1);
    if (!last || last.role !== 'candidate' || last.text === SKIPPED_ANSWER || lastWasFollowUp(req.turns)) return false;
    return true;
  }
  if (asked >= req.questionCount) return false;
  // A new question must not repeat one already asked.
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  return !req.turns.some((x) => x.role === 'interviewer' && norm(x.text) === norm(t.question));
}

/** The scorecard must cover each main question once and every competency once. */
export function acceptInterviewReport(r: AiInterviewReport, questionCount: number): boolean {
  const nums = r.questions.map((q) => q.number);
  if (new Set(nums).size !== nums.length || nums.length !== questionCount || nums.some((n) => n > questionCount)) return false;
  return new Set(r.competencies.map((c) => c.id)).size === COMPETENCIES.length;
}

/**
 * Keeps the newest turns in full and shortens older ones so the request stays under the limit.
 * The first interviewer question and every question text are kept so the model knows what was asked.
 */
export function trimTranscript(turns: readonly InterviewTurn[], maxChars: number = MOCK_INTERVIEW_LIMITS.transcriptChars): InterviewTurn[] {
  const out = turns.map((t) => ({ ...t }));
  const size = () => out.reduce((n, t) => n + t.text.length, 0);
  for (let i = 0; i < out.length - 2 && size() > maxChars; i++) {
    const t = out[i]!;
    if (t.role === 'candidate' && t.text.length > 300) t.text = `${t.text.slice(0, 280)}… [shortened]`;
  }
  return out;
}

/** Average competency score (1-5) and a practice label; never a hiring prediction. */
export function interviewOverall(r: AiInterviewReport): { score: number; label: string } {
  const score = Math.round((r.competencies.reduce((n, c) => n + c.score, 0) / r.competencies.length) * 10) / 10;
  const label = score >= 4.5 ? 'Interview-ready on these topics' : score >= 3.5 ? 'Good, polish the gaps' : score >= 2.5 ? 'Getting there' : 'Needs more practice';
  return { score, label };
}

/** At least half the main questions answered (not skipped), so the interview counts for XP. */
export function interviewEarnsXp(turns: readonly InterviewTurn[], questionCount: number): boolean {
  const answered = turns.filter((t, i) => t.role === 'candidate' && t.text !== SKIPPED_ANSWER && turns[i - 1]?.kind === 'main').length;
  return answered >= Math.ceil(questionCount / 2);
}

/** Upper bound of AI requests an interview can use: one per main question, up to one follow-up after each but the last, plus the scorecard. */
export function interviewRequestBudget(questionCount: number): number {
  return questionCount * 2;
}
