/**
 * Feedback to Learnivo's team: a wrong answer, a bug, an idea, or a 1–5 rating. Sent only when the
 * student presses Send, from a signed-in account, and limited by the database (10 messages a day,
 * one rating a week; see supabase/migrations/20261209130000_syllabus_timetable_feedback_usage.sql).
 * The team sees the message and anything the student chose to attach, never an email or account id.
 */
import { Platform } from 'react-native';
import { useAuth } from './auth';
import { cloudConfigured } from './config';
import { supabase } from './supabase';

export type FeedbackKind = 'wrong_answer' | 'bug' | 'idea' | 'other';
export const FEEDBACK_KINDS: FeedbackKind[] = ['wrong_answer', 'bug', 'idea', 'other'];
export const FEEDBACK_KIND_LABEL: Record<FeedbackKind | 'rating', string> = { wrong_answer: 'Wrong answer', bug: 'Something is broken', idea: 'Idea', other: 'Something else', rating: 'Rating' };
export const FEEDBACK_LIMITS = { min: 10, max: 1000, context: 2000, reply: 500, perDay: 10 } as const;
export const RATING_LABEL = ['', 'Not useful', 'A little useful', 'Useful', 'Very useful', 'I rely on it'] as const;
export const APP_VERSION = '0.1.0';

export interface FeedbackRow {
  id: string;
  kind: FeedbackKind | 'rating';
  area: string;
  message: string;
  context: string | null;
  provider: string | null;
  rating: number | null;
  status: 'open' | 'done';
  reply: string | null;
  created_at: string;
  closed_at: string | null;
}

/** What the team sees: the same, plus where it was sent from. */
export interface TeamFeedback extends FeedbackRow {
  platform: 'web' | 'android' | 'ios';
  app_version: string | null;
}

export class FeedbackError extends Error {}

const MESSAGES: Record<string, string> = {
  not_signed_in: 'Sign in first. Feedback is sent from your account so it can be answered and limited fairly.',
  feedback_daily_limit: `You have sent ${FEEDBACK_LIMITS.perDay} messages in the last day. Please send the next one tomorrow.`,
  feedback_duplicate: 'You sent that same message a few minutes ago. It has reached us.',
  rating_recent: 'You rated Learnivo in the last 7 days. You can rate it again next week.',
  feedback_not_found: 'That message was already closed or no longer exists.',
  feedback_reply_too_long: `Keep the reply to ${FEEDBACK_LIMITS.reply} characters.`,
  not_moderator: 'Only Learnivo moderators can do that.',
};

/** Plain-language message for a database error (never shows raw database text). */
export function feedbackErrorMessage(e: unknown): string {
  const raw = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  for (const [code, msg] of Object.entries(MESSAGES)) if (raw.includes(code)) return msg;
  if (/fetch|network|timeout/i.test(raw)) return 'Feedback needs an internet connection. Your message is still here: try again when you are online.';
  return 'The message could not be sent. Please try again.';
}

/** 'ready', or why feedback cannot be sent from this copy of the app right now. */
export function feedbackState(signedIn: boolean): 'ready' | 'signed_out' | 'not_set_up' {
  if (!cloudConfigured()) return 'not_set_up';
  return signedIn ? 'ready' : 'signed_out';
}

function client() {
  const sb = supabase();
  if (!sb || !useAuth.getState().session) throw new FeedbackError(MESSAGES.not_signed_in);
  return sb;
}

async function run<T>(p: PromiseLike<{ data: T | null; error: unknown }>): Promise<T> {
  let result: { data: T | null; error: unknown };
  try {
    result = await p;
  } catch (e) {
    throw new FeedbackError(feedbackErrorMessage(e));
  }
  if (result.error) throw new FeedbackError(feedbackErrorMessage(result.error));
  return result.data as T;
}

const platform = (): 'web' | 'android' | 'ios' => (Platform.OS === 'android' || Platform.OS === 'ios' ? Platform.OS : 'web');
const COLUMNS = 'id,kind,area,message,context,provider,rating,status,reply,created_at,closed_at';

/** Checks a message before it is sent, so the form can say what is wrong without a round trip. */
export function checkFeedback(message: string, context?: string | null): string | null {
  const m = message.trim();
  if (m.length < FEEDBACK_LIMITS.min) return `Write at least ${FEEDBACK_LIMITS.min} characters, so we can understand the problem.`;
  if (m.length > FEEDBACK_LIMITS.max) return `Keep the message to ${FEEDBACK_LIMITS.max.toLocaleString('en-IN')} characters.`;
  if (context && context.length > FEEDBACK_LIMITS.context) return 'The attached text is too long.';
  return null;
}

/** The question and answer a student may attach to a mistake report, cut to fit. */
export function buildContext(question: string | null | undefined, answer: string): string {
  const q = (question ?? '').trim().slice(0, 500);
  const head = q ? `Question:\n${q}\n\nAnswer:\n` : 'Answer:\n';
  const room = FEEDBACK_LIMITS.context - head.length;
  const a = answer.trim();
  return head + (a.length > room ? `${a.slice(0, room - 1)}…` : a);
}

export interface FeedbackInput {
  kind: FeedbackKind;
  /** Which part of the app, e.g. 'tutor', 'quiz', 'general'. */
  area?: string;
  message: string;
  context?: string | null;
  provider?: string | null;
}

export async function sendFeedback(input: FeedbackInput): Promise<FeedbackRow> {
  const problem = checkFeedback(input.message, input.context);
  if (problem) throw new FeedbackError(problem);
  const area = /^[a-z][a-z0-9_-]{0,29}$/.test(input.area ?? '') ? input.area! : 'general';
  const rows = await run<FeedbackRow[]>(
    client()
      .from('feedback_reports')
      .insert({ kind: input.kind, area, message: input.message.trim(), context: input.context?.trim() || null, provider: input.provider?.slice(0, 80) || null, platform: platform(), app_version: APP_VERSION })
      .select(COLUMNS),
  );
  return rows[0]!;
}

export async function sendRating(rating: number): Promise<void> {
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new FeedbackError('Choose a rating from 1 to 5.');
  await run(client().from('feedback_reports').insert({ kind: 'rating', rating, message: '', platform: platform(), app_version: APP_VERSION }).select('id'));
}

/** The student's own messages and ratings, newest first. */
export async function myFeedback(): Promise<FeedbackRow[]> {
  return run<FeedbackRow[]>(client().from('feedback_reports').select(COLUMNS).order('created_at', { ascending: false }).limit(50));
}

export async function deleteFeedback(id: string): Promise<void> {
  await run(client().from('feedback_reports').delete().eq('id', id).select('id'));
}

// ---------- Learnivo's team ----------

export const loadTeamFeedback = (status: 'open' | 'done') => run<TeamFeedback[]>(client().rpc('admin_feedback', { p_status: status }));

export async function closeFeedback(id: string, reply: string): Promise<void> {
  if (reply.trim().length > FEEDBACK_LIMITS.reply) throw new FeedbackError(MESSAGES.feedback_reply_too_long!);
  await run(client().rpc('admin_close_feedback', { p_id: id, p_reply: reply.trim() || null }));
}

export interface Retention {
  eligible: number;
  came_back: number;
  came_back_later: number;
}

/** Totals only (see docs/METRICS.md). The fields after too_few are missing until five students share. */
export interface Metrics {
  minimum: number;
  measured_students: number;
  accounts: number;
  feedback_open: number;
  ratings: number;
  rating_average: number | null;
  /** AI requests in the last 30 days by outcome; requests leaves out the ones the student stopped. */
  ai?: { days: number; requests: number; ok: number; busy: number; invalid: number; failed: number; interrupted: number; stopped: number; median_ms: number | null } | null;
  too_few: boolean;
  active_today?: number;
  active_7_days?: number;
  active_30_days?: number;
  first_day_students?: number;
  first_day_activity?: number;
  retention?: Record<'d1' | 'd7' | 'd30', Retention>;
  error_days?: number;
  student_days?: number;
  last_14_days?: { day: string; students: number; activities: number; minutes: number }[];
}

export const loadMetrics = () => run<Metrics>(client().rpc('admin_metrics'));

/** "42%", or "–" when there is nothing to divide by. */
export function share(part: number | undefined, whole: number | undefined): string {
  if (!whole || part === undefined) return '–';
  return `${Math.round((part * 1000) / whole) / 10}%`;
}
