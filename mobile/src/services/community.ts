/**
 * Students' solutions under official exam questions (ADR-277). Every call is a database function
 * (supabase/migrations/20261218100000_community_solutions.sql) that checks who is asking, the limits and
 * blocks, so nothing here is trusted for access control. Text is checked here first only so a student
 * sees the problem before anything is sent.
 */
import { checkCommunityName, checkSolutionBody, normaliseCommunityName, normaliseFinalAnswer, SOLUTION_LIMITS } from '@learnivo/shared';
import { create } from 'zustand';
import { useAuth } from './auth';
import { cloudConfigured } from './config';
import { setBlocked } from './groups';
import { supabase } from './supabase';

export interface Solution {
  id: string;
  body: string;
  final_answer: string | null;
  helpful: number;
  created_at: string;
  name: string;
  author_id: string;
  mine: boolean;
  voted: boolean;
  reported: boolean;
  hidden: boolean;
  hidden_reason: string | null;
}

export type SolutionSort = 'helpful' | 'newest';

export class CommunityError extends Error {}

const MESSAGES: Record<string, string> = {
  not_signed_in: 'Sign in to read and share solutions.',
  account_suspended: 'Your account is suspended from the community by Learnivo moderators. See Study groups for the reason and to appeal.',
  no_community_name: 'Choose your community name first.',
  name_length: `Choose a name of ${SOLUTION_LIMITS.nameMin} to ${SOLUTION_LIMITS.nameMax} characters.`,
  name_contact: 'Please don’t use an email address, phone number or link as your name.',
  name_reserved: 'That name could look official. Choose another one.',
  name_taken: 'Another student already uses that name. Try adding an initial.',
  name_changed_recently: 'You changed your name less than a day ago. Try again tomorrow.',
  bad_question: 'Solutions can only be shared under official exam questions.',
  solution_too_short: `Explain your working in at least ${SOLUTION_LIMITS.bodyMin} characters.`,
  solution_too_long: `Keep it under ${SOLUTION_LIMITS.bodyMax.toLocaleString('en-US')} characters.`,
  bad_answer: 'Write your final answer as A, B, C or D, or as a number.',
  no_links: 'Links aren’t allowed in solutions. Write the working out instead.',
  no_contact: 'That looks like a phone number or email address. For everyone’s safety, don’t post contact details.',
  solution_exists: 'You’ve already shared a solution to this question. Delete it first to post a new one.',
  posting_too_fast: 'You’re posting very fast. Wait a few minutes, then try again.',
  solution_daily_limit: 'You’ve shared 40 solutions today, the daily limit. Thank you! Try again tomorrow.',
  duplicate_solution: 'You’ve already posted exactly this text under another question.',
  solution_not_found: 'That solution has been removed.',
  own_solution: 'That’s your own solution.',
  voting_too_fast: 'You’re marking very fast. Wait a little, then try again.',
  report_bad_reason: `Say briefly what’s wrong (${SOLUTION_LIMITS.reasonMin} to ${SOLUTION_LIMITS.reasonMax} characters).`,
  too_many_reports: 'You’ve sent 20 reports today. Try again tomorrow.',
  too_many_questions: 'Too many questions at once.',
};

/** Plain-language message for a database error (never raw database text). */
export function communityErrorMessage(e: unknown): string {
  const raw = e instanceof Error ? e.message : typeof e === 'object' && e && 'message' in e ? String((e as { message: unknown }).message) : String(e);
  for (const [code, msg] of Object.entries(MESSAGES)) if (raw.includes(code)) return msg;
  // The database change isn't on the server yet (the function is missing).
  if (/PGRST202|Could not find the function|schema cache/i.test(raw)) return 'Students’ solutions aren’t switched on yet. Try again after the next update.';
  if (/fetch|network|Failed to fetch|timeout/i.test(raw)) return 'Students’ solutions need an internet connection.';
  return 'Something went wrong. Please try again.';
}

/** Why this device can't use the community right now, or null when it can. */
export function communityUnavailable(): 'no-cloud' | 'signed-out' | null {
  if (!cloudConfigured()) return 'no-cloud';
  if (!useAuth.getState().session) return 'signed-out';
  return null;
}

async function call<T>(fn: string, args?: Record<string, unknown>): Promise<T> {
  const sb = supabase();
  if (!sb || !useAuth.getState().session) throw new CommunityError(MESSAGES.not_signed_in!);
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new CommunityError(communityErrorMessage(error));
  return data as T;
}

/** The signed-in student's community name: undefined while unknown, null when not chosen yet. */
export const useCommunityName = create<{ userId: string | null; name: string | null | undefined }>(() => ({ userId: null, name: undefined }));

export async function loadCommunityName(): Promise<string | null> {
  const userId = useAuth.getState().session?.user.id ?? null;
  const cached = useCommunityName.getState();
  if (userId && cached.userId === userId && cached.name !== undefined) return cached.name;
  const sb = supabase();
  if (!sb || !userId) return null;
  const { data, error } = await sb.from('community_profiles').select('display_name').eq('user_id', userId).maybeSingle();
  if (error) throw new CommunityError(communityErrorMessage(error));
  const name = (data as { display_name?: string } | null)?.display_name ?? null;
  if (useAuth.getState().session?.user.id === userId) useCommunityName.setState({ userId, name });
  return name;
}

export async function setCommunityName(input: string): Promise<string> {
  const problem = checkCommunityName(input);
  if (problem) throw new CommunityError(problem);
  const res = await call<{ display_name: string }>('set_community_name', { p_name: normaliseCommunityName(input) });
  useCommunityName.setState({ userId: useAuth.getState().session?.user.id ?? null, name: res.display_name });
  return res.display_name;
}

export const loadSolutions = (key: string, sort: SolutionSort) => call<Solution[]>('question_solutions_for', { p_key: key, p_sort: sort });

/**
 * Solution counts for many questions at once, kept for the session. Questions without solutions are 0.
 * Fails quietly (returns what is known): a missing count never blocks studying.
 */
export const useSolutionCounts = create<{ counts: Record<string, number> }>(() => ({ counts: {} }));

export async function refreshSolutionCounts(keys: readonly string[]): Promise<void> {
  if (communityUnavailable() || !keys.length) return;
  const unique = [...new Set(keys)];
  try {
    for (let i = 0; i < unique.length; i += 200) {
      const part = unique.slice(i, i + 200);
      const got = await call<Record<string, number>>('question_solution_counts', { p_keys: part });
      useSolutionCounts.setState((s) => ({ counts: { ...s.counts, ...Object.fromEntries(part.map((k) => [k, got[k] ?? 0])) } }));
    }
  } catch {
    // Offline or not switched on yet: show the links without a number.
  }
}

function setCount(key: string, change: (n: number) => number) {
  useSolutionCounts.setState((s) => ({ counts: { ...s.counts, [key]: Math.max(0, change(s.counts[key] ?? 0)) } }));
}

export async function postSolution(key: string, body: string, finalAnswer: string): Promise<string> {
  const problem = checkSolutionBody(body);
  if (problem) throw new CommunityError(problem);
  const answer = normaliseFinalAnswer(finalAnswer);
  if (answer === null) throw new CommunityError(MESSAGES.bad_answer!);
  const id = await call<string>('post_solution', { p_key: key, p_body: body.trim(), p_answer: answer || null });
  setCount(key, (n) => n + 1);
  return id;
}

export async function deleteSolution(key: string, id: string): Promise<void> {
  await call<void>('delete_my_solution', { p_solution: id });
  setCount(key, (n) => n - 1);
}

export const voteSolution = (id: string, helpful: boolean) => call<number>('vote_solution', { p_solution: id, p_helpful: helpful });

export async function reportSolution(id: string, reason: string): Promise<void> {
  const r = reason.trim();
  if (r.length < SOLUTION_LIMITS.reasonMin || r.length > SOLUTION_LIMITS.reasonMax) throw new CommunityError(MESSAGES.report_bad_reason!);
  await call<void>('report_solution', { p_solution: id, p_reason: r });
}

/** Hides every solution (and group post) from this student, for you only. Undo with unblockStudent(). */
export async function blockAuthor(userId: string): Promise<void> {
  try {
    await setBlocked(userId, true);
  } catch (e) {
    throw new CommunityError(e instanceof Error ? e.message : communityErrorMessage(e));
  }
}

export interface BlockedStudent {
  user_id: string;
  name: string;
  blocked_at: string;
}

export const loadBlocked = () => call<BlockedStudent[]>('my_blocked_students');

export async function unblockStudent(userId: string): Promise<void> {
  try {
    await setBlocked(userId, false);
  } catch (e) {
    throw new CommunityError(e instanceof Error ? e.message : communityErrorMessage(e));
  }
}
